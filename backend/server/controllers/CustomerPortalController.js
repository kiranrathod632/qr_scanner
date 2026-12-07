import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Customer from "../models/Customer.js";
import Vehicle from "../models/Vehicle.js";
import EmergencyContact from "../models/EmergencyContact.js";
import CustomerDocument, { CUSTOMER_DOCUMENT_TYPES } from "../models/CustomerDocument.js";
import QRTag from "../models/QRTag.js";
import Subscription from "../models/Subscription.js";
import ScanLog from "../models/ScanLog.js";
import AlertLog from "../models/AlertLog.js";
import CallRecord from "../models/CallRecord.js";
import Role from "../models/Role.js";
import { generateCustomerToken } from "../middlewares/customerAuthMiddleware.js";
import {
  ACTIVE_TAG_STATUSES,
  BLOCKED_TAG_STATUSES,
  buildMobileQuery,
  formatDateTime,
  formatDateYMD,
  resolveTagActive,
  resolveTagPayment,
} from "../lib/roleScope.js";
import { extractScannedTagIdentifier } from "./adminController/userAdminController.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOAD_ROOT = path.resolve(__dirname, "../../uploads/customer_documents");

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_RELATIONS = [
  "Father",
  "Mother",
  "Husband",
  "Wife",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Friend",
];

const ALLOWED_MIME_EXTENSIONS = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

const formatCustomerProfile = (customer) => ({
  _id: customer._id,
  id: `CUST-${String(customer._id).slice(-4).toUpperCase()}`,
  full_name: customer.full_name || customer.name || "",
  mobile_number: customer.mobile_number || "",
  alternate_mobile_number: customer.alternate_mobile_number || "",
  email: customer.email || "",
  blood_group: customer.blood_group || "",
  address: customer.address || "",
  city: customer.city || "",
  state: customer.state || "",
  pincode: customer.pincode || "",
  is_active: customer.is_active !== false,
  joinedDate: formatDateYMD(customer.createdAt),
});

const formatDocumentRecord = (doc) => {
  const now = Date.now();
  let expiryStatus = "no_expiry";
  if (doc.expiryDate) {
    const expMs = new Date(doc.expiryDate).getTime();
    if (!Number.isNaN(expMs)) {
      const diffDays = Math.ceil((expMs - now) / 86400000);
      if (diffDays < 0) expiryStatus = "expired";
      else if (diffDays <= 30) expiryStatus = "expiring_soon";
      else expiryStatus = "valid";
    }
  }

  return {
    _id: doc._id,
    customer_id: doc.customer_id,
    vehicle_id: doc.vehicle_id?._id || doc.vehicle_id || null,
    vehicleNumber: doc.vehicle_id?.vehicle_number || "",
    vehicleModel: doc.vehicle_id?.vehicle_model || "",
    docType: doc.docType,
    title: doc.title,
    documentNumber: doc.documentNumber || "",
    providerName: doc.providerName || "",
    issueDate: doc.issueDate ? formatDateYMD(doc.issueDate) : "",
    expiryDate: doc.expiryDate ? formatDateYMD(doc.expiryDate) : "",
    expiryStatus,
    notes: doc.notes || "",
    hasFile: Boolean(doc.storagePath),
    fileName: doc.fileName || "",
    mimeType: doc.mimeType || "",
    fileSize: Number(doc.fileSize || 0),
    createdAt: formatDateYMD(doc.createdAt),
  };
};

const parseDateOrNull = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

const resolveSafeStorageFullPath = (relativePath) => {
  if (!relativePath) return "";
  const fullPath = path.resolve(UPLOAD_ROOT, relativePath);
  if (!fullPath.startsWith(UPLOAD_ROOT)) {
    throw new Error("Invalid storage path");
  }
  return fullPath;
};

const removeStoredDocumentFile = async (relativePath) => {
  if (!relativePath) return;
  try {
    const fullPath = resolveSafeStorageFullPath(relativePath);
    await fs.unlink(fullPath);
  } catch {
    // Ignore missing file cleanup errors
  }
};

const saveUploadedDocumentFile = async ({ customerId, fileName, mimeType, fileData }) => {
  if (!fileData) return null;

  let resolvedMime = String(mimeType || "").toLowerCase().trim();
  let base64Payload = String(fileData || "").trim();

  const dataUrlMatch = base64Payload.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    resolvedMime = resolvedMime || dataUrlMatch[1].toLowerCase().trim();
    base64Payload = dataUrlMatch[2];
  }

  const ext = ALLOWED_MIME_EXTENSIONS[resolvedMime];
  if (!ext) {
    const err = new Error("Unsupported file type. Allowed: PDF, JPG, PNG, WEBP");
    err.statusCode = 400;
    throw err;
  }

  const buffer = Buffer.from(base64Payload, "base64");
  if (!buffer.length) {
    const err = new Error("Uploaded file is empty or invalid");
    err.statusCode = 400;
    throw err;
  }

  if (buffer.length > MAX_DOCUMENT_BYTES) {
    const err = new Error("File size exceeds 5 MB limit");
    err.statusCode = 400;
    throw err;
  }

  const safeCustomerDir = String(customerId).replace(/[^a-zA-Z0-9_-]/g, "");
  const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  const relativePath = path.join(safeCustomerDir, uniqueName);
  const fullPath = resolveSafeStorageFullPath(relativePath);

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);

  const cleanOriginalName = path
    .basename(String(fileName || `document${ext}`))
    .replace(/[^\w.\-() ]+/g, "_");

  return {
    fileName: cleanOriginalName || `document${ext}`,
    mimeType: resolvedMime,
    fileSize: buffer.length,
    storagePath: relativePath,
  };
};

const findAndValidateAvailableTag = async (rawTagCode) => {
  const cleanCode = String(rawTagCode || "").trim();
  if (!cleanCode) return null;

  const { tagCode: parsedCode, qrToken } = extractScannedTagIdentifier(cleanCode);
  const tag = await QRTag.findOne({
    $or: [
      ...(parsedCode ? [{ tagCode: parsedCode }] : []),
      ...(qrToken ? [{ qrToken }] : []),
    ],
  });

  if (!tag) {
    const err = new Error("Entered QR sticker code was not found");
    err.statusCode = 404;
    throw err;
  }

  if (tag.customer_id) {
    const err = new Error(`QR tag ${tag.tagCode} is already linked to another customer`);
    err.statusCode = 409;
    throw err;
  }

  if (BLOCKED_TAG_STATUSES.includes(tag.status)) {
    const err = new Error(`QR tag ${tag.tagCode} is blocked and cannot be linked`);
    err.statusCode = 400;
    throw err;
  }

  return tag;
};

const attachTagToCustomerVehicle = async (tag, customerId, vehicle) => {
  tag.customer_id = customerId;
  if (vehicle) {
    tag.vehicle_id = vehicle._id;
    tag.vehicleDetails = {
      ...(tag.vehicleDetails || {}),
      vehicleNumber: vehicle.vehicle_number,
      makeModel: vehicle.vehicle_model,
      vehicleType: vehicle.vehicle_type,
    };
  }
  tag.claimedAt = new Date();
  if (!ACTIVE_TAG_STATUSES.includes(tag.status)) {
    tag.status = resolveTagPayment(tag).isPaid ? "activated" : "assigned";
  }
  if (tag.status === "activated" && !tag.activatedAt) {
    tag.activatedAt = new Date();
  }
  await tag.save();
  return tag;
};

/**
 * GET /api/customer-portal/verify-qr?code=RT-10001
 * Verifies whether a QR sticker code is valid, unblocked, and available to link.
 */
export const verifyPortalQrTag = async (req, res) => {
  try {
    const rawCode = req.query.code || req.params.code || "";
    const cleanCode = String(rawCode || "").trim();
    if (!cleanCode) {
      return res.status(400).json({
        success: false,
        code: "INVALID_CODE",
        message: "Please scan or enter a QR sticker code",
      });
    }

    const { tagCode: parsedCode, qrToken } = extractScannedTagIdentifier(cleanCode);
    const tag = await QRTag.findOne({
      $or: [
        ...(parsedCode ? [{ tagCode: parsedCode }] : []),
        ...(qrToken ? [{ qrToken }] : []),
      ],
    });

    if (!tag) {
      return res.status(404).json({
        success: false,
        code: "NOT_FOUND",
        message: `QR sticker "${parsedCode || cleanCode}" was not found`,
      });
    }

    if (BLOCKED_TAG_STATUSES.includes(tag.status)) {
      return res.status(400).json({
        success: false,
        code: "BLOCKED",
        message: `QR sticker ${tag.tagCode} is blocked and cannot be linked`,
      });
    }

    if (tag.customer_id) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_CLAIMED",
        message: `QR sticker ${tag.tagCode} is already registered to another customer`,
      });
    }

    const pay = resolveTagPayment(tag);
    return res.status(200).json({
      success: true,
      message: `QR sticker ${tag.tagCode} is available`,
      data: {
        tagCode: tag.tagCode,
        isPaid: pay.isPaid,
        paymentStatus: pay.paymentStatus,
      },
    });
  } catch (error) {
    console.error("verifyPortalQrTag error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify QR sticker",
      error: error.message,
    });
  }
};

/**
 * POST /api/customer-portal/register
 * Customer self-registration with password and optional vehicle, QR tag & emergency contacts.
 */
export const registerCustomerAccount = async (req, res) => {
  try {
    const {
      full_name,
      name,
      mobile_number,
      phone,
      alternate_mobile_number = "",
      email = "",
      password,
      blood_group = "",
      address = "",
      city = "",
      state = "",
      pincode = "",
      vehicle_number = "",
      vehicle_type = "Car",
      vehicle_model = "",
      tagCode = "",
      emergency_contacts,
    } = req.body || {};

    const cleanName = String(full_name || name || "").trim();
    const cleanPhone = String(mobile_number || phone || "").trim();
    const cleanEmail = String(email || "").toLowerCase().trim();
    const cleanPassword = String(password || "");

    if (!cleanName || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: "Full name and mobile number are required",
      });
    }

    if (!cleanPassword || cleanPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const mobileQuery = buildMobileQuery(cleanPhone);
    const existingByMobile = mobileQuery ? await Customer.findOne(mobileQuery) : null;
    if (existingByMobile) {
      return res.status(409).json({
        success: false,
        message: "This mobile number is already registered. Please sign in.",
      });
    }

    if (cleanEmail) {
      const existingByEmail = await Customer.findOne({ email: cleanEmail });
      if (existingByEmail) {
        return res.status(409).json({
          success: false,
          message: "This email is already registered. Please sign in.",
        });
      }
    }

    const rawContacts = Array.isArray(emergency_contacts) ? emergency_contacts : [];
    const validContacts = rawContacts.filter(
      (c) =>
        String(c?.mobile_number || c?.phone || "").trim() ||
        String(c?.full_name || c?.name || "").trim()
    );
    if (validContacts.length > 3) {
      return res.status(400).json({
        success: false,
        message: "Maximum 3 emergency contacts allowed per customer",
      });
    }

    let linkedTag = null;
    if (String(tagCode || "").trim()) {
      linkedTag = await findAndValidateAvailableTag(tagCode);
    }

    const customerRole = await Role.findOne({
      $or: [{ key: "customer" }, { name: /^customer$/i }],
    });

    const customer = await Customer.create({
      full_name: cleanName,
      mobile_number: cleanPhone,
      alternate_mobile_number: String(alternate_mobile_number || "").trim(),
      email: cleanEmail,
      password: cleanPassword,
      blood_group: String(blood_group || "").trim(),
      address: String(address || "").trim(),
      city: String(city || "").trim(),
      state: String(state || "").trim(),
      pincode: String(pincode || "").trim(),
      role_id: customerRole?._id || undefined,
      registeredBy: null,
      is_active: true,
    });

    let createdVehicle = null;
    const cleanVehicleNumber = String(vehicle_number || "").toUpperCase().trim();
    if (cleanVehicleNumber) {
      createdVehicle = await Vehicle.create({
        customer_id: customer._id,
        vehicle_number: cleanVehicleNumber,
        vehicle_type: String(vehicle_type || "Car").trim(),
        vehicle_model: String(vehicle_model || "").trim(),
        is_active: true,
      });
    }

    if (validContacts.length > 0) {
      const contactsToCreate = validContacts.map((ec, idx) => {
        const rel = String(ec.relationship || "Friend").trim();
        return {
          customer_id: customer._id,
          full_name: String(ec.full_name || ec.name || "").trim() || "Emergency Contact",
          mobile_number: String(ec.mobile_number || ec.phone || "").trim() || cleanPhone,
          alternate_mobile_number: String(ec.alternate_mobile_number || "").trim(),
          relationship: ALLOWED_RELATIONS.includes(rel) ? rel : "Friend",
          is_primary: ec.is_primary !== undefined ? Boolean(ec.is_primary) : idx === 0,
          is_active: true,
        };
      });
      await EmergencyContact.insertMany(contactsToCreate);
    }

    if (linkedTag) {
      await attachTagToCustomerVehicle(linkedTag, customer._id, createdVehicle);
    }

    const token = generateCustomerToken(customer._id);

    return res.status(201).json({
      success: true,
      message: "Customer account registered successfully",
      data: {
        ...formatCustomerProfile(customer),
        token,
      },
    });
  } catch (error) {
    console.error("registerCustomerAccount error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to register customer account",
    });
  }
};

/**
 * POST /api/customer-portal/login
 * Authenticate a customer via mobile_number or email + password.
 */
export const loginCustomerAccount = async (req, res) => {
  try {
    const { identifier, email, mobile_number, phone, password } = req.body || {};
    const rawIdentifier = String(identifier || email || mobile_number || phone || "").trim();

    if (!rawIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Mobile number or email, and password are required",
      });
    }

    const query = rawIdentifier.includes("@")
      ? { email: rawIdentifier.toLowerCase() }
      : buildMobileQuery(rawIdentifier);

    const customer = await Customer.findOne(query).select("+password");

    if (!customer) {
      return res.status(401).json({
        success: false,
        message: "Invalid mobile number/email or password",
      });
    }

    if (customer.is_active === false) {
      return res.status(403).json({
        success: false,
        message: "Your customer account is blocked. Please contact support.",
      });
    }

    if (!customer.password) {
      return res.status(401).json({
        success: false,
        code: "PASSWORD_NOT_SET",
        message:
          "Portal password is not set for this account yet. Use 'Activate Existing Account' to create a password.",
      });
    }

    const isMatch = await customer.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid mobile number/email or password",
      });
    }

    const token = generateCustomerToken(customer._id);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        ...formatCustomerProfile(customer),
        token,
      },
    });
  } catch (error) {
    console.error("loginCustomerAccount error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to login",
      error: error.message,
    });
  }
};

/**
 * POST /api/customer-portal/activate-account
 * Sets an initial portal password for an existing customer who was registered without a password.
 */
export const activateCustomerAccount = async (req, res) => {
  try {
    const { mobile_number, full_name, password } = req.body || {};
    const cleanPhone = String(mobile_number || "").trim();
    const cleanName = String(full_name || "").trim();
    const cleanPassword = String(password || "");

    if (!cleanPhone || !cleanName || cleanPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Registered mobile number, full name, and password (min 6 chars) are required",
      });
    }

    const query = buildMobileQuery(cleanPhone);
    const customer = await Customer.findOne(query).select("+password");

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "No customer account found with this mobile number",
      });
    }

    if (customer.is_active === false) {
      return res.status(403).json({
        success: false,
        message: "Your customer account is blocked. Please contact support.",
      });
    }

    if (customer.password) {
      return res.status(409).json({
        success: false,
        message: "This account already has a password. Please sign in normally.",
      });
    }

    const storedName = String(customer.full_name || customer.name || "").trim().toLowerCase();
    if (storedName && storedName !== cleanName.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: "Full name does not match the registered customer record",
      });
    }

    customer.password = cleanPassword;
    await customer.save();

    const token = generateCustomerToken(customer._id);

    return res.status(200).json({
      success: true,
      message: "Portal password set successfully",
      data: {
        ...formatCustomerProfile(customer),
        token,
      },
    });
  } catch (error) {
    console.error("activateCustomerAccount error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to activate portal access",
      error: error.message,
    });
  }
};

/**
 * POST /api/customer-portal/forgot-password
 * Resets or sets a customer's portal password after verifying mobile_number and full_name.
 */
export const forgotCustomerPassword = async (req, res) => {
  try {
    const { mobile_number, full_name, new_password, password } = req.body || {};
    const cleanPhone = String(mobile_number || "").trim();
    const cleanName = String(full_name || "").trim();
    const cleanPassword = String(new_password || password || "");

    if (!cleanPhone || !cleanName || cleanPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Registered mobile number, full name, and new password (min 6 chars) are required",
      });
    }

    const query = buildMobileQuery(cleanPhone);
    const customer = await Customer.findOne(query).select("+password");

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "No customer account found with this mobile number",
      });
    }

    if (customer.is_active === false) {
      return res.status(403).json({
        success: false,
        message: "Your customer account is blocked. Please contact support.",
      });
    }

    const storedName = String(customer.full_name || customer.name || "").trim().toLowerCase();
    if (storedName && storedName !== cleanName.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: "Full name does not match the registered customer record",
      });
    }

    customer.password = cleanPassword;
    await customer.save();

    return res.status(200).json({
      success: true,
      message: "Password updated successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("forgotCustomerPassword error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reset password",
      error: error.message,
    });
  }
};

/**
 * GET /api/customer-portal/me
 */
export const getCustomerMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    data: formatCustomerProfile(req.customer),
  });
};

/**
 * GET /api/customer-portal/dashboard
 * Full customer dashboard payload: profile, vehicles, QR tags, emergency contacts, documents, subscriptions, scans.
 */
export const getCustomerDashboard = async (req, res) => {
  try {
    const customer = req.customer;

    const vehicles = await Vehicle.find({ customer_id: customer._id }).sort({ createdAt: -1 });
    const vehicleIds = vehicles.map((v) => v._id);

    const [tags, contacts, documents, subscriptions] = await Promise.all([
      QRTag.find({
        $or: [
          { customer_id: customer._id },
          ...(vehicleIds.length > 0 ? [{ vehicle_id: { $in: vehicleIds } }] : []),
        ],
      }).sort({ createdAt: -1 }),
      EmergencyContact.find({ customer_id: customer._id }).sort({
        is_primary: -1,
        createdAt: 1,
      }),
      CustomerDocument.find({ customer_id: customer._id, is_active: true })
        .populate("vehicle_id", "vehicle_number vehicle_model vehicle_type")
        .sort({ createdAt: -1 }),
      Subscription.find({ customer_id: customer._id }).sort({ expiryDate: -1 }),
    ]);

    const tagIds = tags.map((t) => t._id);
    const tagCodes = tags.map((t) => t.tagCode).filter(Boolean);
    const [scans, alertLogs, callRecords] = await Promise.all([
      ScanLog.find({
        $or: [
          { customer_id: customer._id },
          ...(tagIds.length > 0 ? [{ tag_id: { $in: tagIds } }] : []),
          ...(tagCodes.length > 0 ? [{ tagCode: { $in: tagCodes } }] : []),
        ],
      })
        .sort({ scannedAt: -1 })
        .limit(25),
      AlertLog.find({
        $or: [
          { customer_id: customer._id },
          ...(tagCodes.length > 0 ? [{ tagCode: { $in: tagCodes } }] : []),
        ],
      })
        .sort({ sentAt: -1 })
        .limit(30),
      CallRecord.find({
        $or: [
          { customer_id: customer._id },
          ...(tagCodes.length > 0 ? [{ tagCode: { $in: tagCodes } }] : []),
        ],
      })
        .sort({ callTime: -1 })
        .limit(20),
    ]);

    const tagByVehicle = new Map();
    for (const t of tags) {
      if (t.vehicle_id && !tagByVehicle.has(String(t.vehicle_id))) {
        tagByVehicle.set(String(t.vehicle_id), t);
      }
    }

    const formattedDocs = documents.map(formatDocumentRecord);
    const expiredDocsCount = formattedDocs.filter((d) => d.expiryStatus === "expired").length;
    const expiringSoonDocsCount = formattedDocs.filter(
      (d) => d.expiryStatus === "expiring_soon"
    ).length;

    const formattedTags = tags.map((t) => {
      const pay = resolveTagPayment(t);
      const isActivated = resolveTagActive(t);
      return {
        _id: t._id,
        tagCode: t.tagCode,
        vehicle_id: t.vehicle_id || null,
        vehicleNumber: t.vehicleDetails?.vehicleNumber || "",
        paymentStatus: pay.paymentStatus,
        isPaid: pay.isPaid,
        isActivated,
        activeStatus: isActivated ? "Active" : "Deactive",
        activatedAt: formatDateYMD(t.activatedAt || t.claimedAt || t.createdAt),
        totalScans: Number(t.totalScans || 0),
      };
    });

    const unacknowledgedAlertsCount = alertLogs.filter((a) =>
      ["Pending", "Call Initiated"].includes(a.ownerResponse)
    ).length;

    return res.status(200).json({
      success: true,
      data: {
        customer: formatCustomerProfile(customer),
        summary: {
          vehiclesCount: vehicles.length,
          activeQrCount: formattedTags.filter((t) => t.isActivated).length,
          totalQrCount: formattedTags.length,
          emergencyContactsCount: contacts.length,
          documentsCount: formattedDocs.length,
          expiredDocsCount,
          expiringSoonDocsCount,
          totalScans: scans.length,
          totalAlerts: alertLogs.length,
          unreadAlertsCount: unacknowledgedAlertsCount,
          totalCalls: callRecords.length,
        },
        vehicles: vehicles.map((v) => {
          const linkedTag = tagByVehicle.get(String(v._id));
          return {
            _id: v._id,
            vehicle_number: v.vehicle_number || "",
            vehicle_type: v.vehicle_type || "Car",
            vehicle_model: v.vehicle_model || "",
            notes: v.notes || "",
            is_active: v.is_active !== false,
            tagCode: linkedTag?.tagCode || v.qr_code || "",
            tagActive: linkedTag ? resolveTagActive(linkedTag) : false,
            createdAt: formatDateYMD(v.createdAt),
          };
        }),
        qrTags: formattedTags,
        emergencyContacts: contacts.map((ec) => ({
          _id: ec._id,
          full_name: ec.full_name || ec.name || "",
          mobile_number: ec.mobile_number || "",
          alternate_mobile_number: ec.alternate_mobile_number || "",
          address: ec.address || "",
          relationship: ec.relationship || "Friend",
          is_primary: Boolean(ec.is_primary),
        })),
        documents: formattedDocs,
        subscriptions: subscriptions.map((s) => ({
          _id: s._id,
          subCode: s.subCode,
          planName: s.planName,
          amount: Number(s.amount || 0),
          startDate: formatDateYMD(s.startDate),
          expiryDate: formatDateYMD(s.expiryDate),
          status: s.status,
        })),
        recentScans: scans.map((sc) => ({
          _id: sc._id,
          scanCode: sc.scanCode,
          tagCode: sc.tagCode,
          vehicleNo: sc.vehicleNo,
          reason: sc.reason,
          location: sc.scannerCity || sc.location || "India",
          device: sc.device || "Mobile Browser",
          status: sc.status || sc.outcome,
          scannedAt: formatDateTime(sc.scannedAt),
        })),
        alertLogs: alertLogs.map((al) => ({
          _id: al._id,
          alertCode: al.alertCode,
          tagCode: al.tagCode,
          vehicleNo: al.vehicleNo,
          alertType: al.alertType,
          channel: al.channel || "WhatsApp + SMS",
          deliveryStatus: al.deliveryStatus || "Delivered",
          ownerResponse: al.ownerResponse || "Pending",
          isAcknowledged: !["Pending", "Call Initiated"].includes(al.ownerResponse),
          sentAt: formatDateTime(al.sentAt),
        })),
        callRecords: callRecords.map((cr) => ({
          _id: cr._id,
          callCode: cr.callCode,
          tagCode: cr.tagCode,
          vehicleNo: cr.vehicleNo,
          virtualBridgeNumber: cr.virtualBridgeNumber,
          callDuration: cr.callDuration,
          status: cr.status,
          callTime: formatDateTime(cr.callTime),
        })),
      },
    });
  } catch (error) {
    console.error("getCustomerDashboard error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load customer dashboard",
      error: error.message,
    });
  }
};

/**
 * PUT /api/customer-portal/profile
 */
export const updateCustomerProfile = async (req, res) => {
  try {
    const customer = await Customer.findById(req.customer._id).select("+password");
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    const {
      full_name,
      alternate_mobile_number,
      email,
      blood_group,
      address,
      city,
      state,
      pincode,
      current_password,
      new_password,
    } = req.body || {};

    if (full_name !== undefined) {
      const cleanName = String(full_name).trim();
      if (!cleanName) {
        return res.status(400).json({ success: false, message: "Full name cannot be empty" });
      }
      customer.full_name = cleanName;
    }

    if (email !== undefined) {
      const cleanEmail = String(email).toLowerCase().trim();
      if (cleanEmail && cleanEmail !== customer.email) {
        const dup = await Customer.findOne({ email: cleanEmail, _id: { $ne: customer._id } });
        if (dup) {
          return res.status(409).json({
            success: false,
            message: "This email is already linked to another customer account",
          });
        }
      }
      customer.email = cleanEmail;
    }

    if (alternate_mobile_number !== undefined) {
      customer.alternate_mobile_number = String(alternate_mobile_number).trim();
    }
    if (blood_group !== undefined) customer.blood_group = String(blood_group).trim();
    if (address !== undefined) customer.address = String(address).trim();
    if (city !== undefined) customer.city = String(city).trim();
    if (state !== undefined) customer.state = String(state).trim();
    if (pincode !== undefined) customer.pincode = String(pincode).trim();

    if (new_password) {
      if (String(new_password).length < 6) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 6 characters",
        });
      }
      if (customer.password) {
        const ok = await customer.comparePassword(String(current_password || ""));
        if (!ok) {
          return res.status(400).json({
            success: false,
            message: "Current password is incorrect",
          });
        }
      }
      customer.password = String(new_password);
    }

    await customer.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: formatCustomerProfile(customer),
    });
  } catch (error) {
    console.error("updateCustomerProfile error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update profile",
      error: error.message,
    });
  }
};

/**
 * POST /api/customer-portal/vehicles
 */
export const addCustomerVehicle = async (req, res) => {
  try {
    const {
      vehicle_number,
      vehicle_type = "Car",
      vehicle_model = "",
      notes = "",
      tagCode = "",
    } = req.body || {};

    const cleanNumber = String(vehicle_number || "").toUpperCase().trim();
    if (!cleanNumber) {
      return res.status(400).json({
        success: false,
        message: "Vehicle number is required",
      });
    }

    let linkedTag = null;
    if (String(tagCode || "").trim()) {
      linkedTag = await findAndValidateAvailableTag(tagCode);
    }

    const vehicle = await Vehicle.create({
      customer_id: req.customer._id,
      vehicle_number: cleanNumber,
      vehicle_type: String(vehicle_type || "Car").trim(),
      vehicle_model: String(vehicle_model || "").trim(),
      notes: String(notes || "").trim(),
      is_active: true,
    });

    if (linkedTag) {
      await attachTagToCustomerVehicle(linkedTag, req.customer._id, vehicle);
    }

    return res.status(201).json({
      success: true,
      message: linkedTag
        ? `Vehicle ${vehicle.vehicle_number} added and linked to QR ${linkedTag.tagCode}`
        : `Vehicle ${vehicle.vehicle_number} added successfully`,
      data: {
        _id: vehicle._id,
        vehicle_number: vehicle.vehicle_number,
        vehicle_type: vehicle.vehicle_type,
        vehicle_model: vehicle.vehicle_model,
        notes: vehicle.notes,
        tagCode: linkedTag?.tagCode || "",
      },
    });
  } catch (error) {
    console.error("addCustomerVehicle error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to add vehicle",
    });
  }
};

/**
 * PUT /api/customer-portal/vehicles/:vehicleId
 */
export const updateCustomerVehicle = async (req, res) => {
  try {
    const { vehicleId } = req.params;
    const vehicle = await Vehicle.findOne({
      _id: vehicleId,
      customer_id: req.customer._id,
    });

    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    const { vehicle_number, vehicle_type, vehicle_model, notes, tagCode } = req.body || {};

    const existingLinkedTag = await QRTag.findOne({
      vehicle_id: vehicle._id,
      customer_id: req.customer._id,
    });

    if (String(tagCode || "").trim() && existingLinkedTag) {
      if (extractScannedTagIdentifier(tagCode).tagCode !== existingLinkedTag.tagCode) {
        return res.status(400).json({
          success: false,
          message: `QR sticker ${existingLinkedTag.tagCode} is already assigned to this vehicle and cannot be changed`,
        });
      }
    }

    let linkedTag = null;
    if (String(tagCode || "").trim() && !existingLinkedTag) {
      linkedTag = await findAndValidateAvailableTag(tagCode);
    }

    if (vehicle_number !== undefined) {
      const cleanNumber = String(vehicle_number).toUpperCase().trim();
      if (!cleanNumber) {
        return res.status(400).json({ success: false, message: "Vehicle number cannot be empty" });
      }
      vehicle.vehicle_number = cleanNumber;
    }
    if (vehicle_type !== undefined) vehicle.vehicle_type = String(vehicle_type).trim() || "Car";
    if (vehicle_model !== undefined) vehicle.vehicle_model = String(vehicle_model).trim();
    if (notes !== undefined) vehicle.notes = String(notes).trim();

    await vehicle.save();

    if (linkedTag) {
      await attachTagToCustomerVehicle(linkedTag, req.customer._id, vehicle);
    } else {
      await QRTag.updateMany(
        { vehicle_id: vehicle._id, customer_id: req.customer._id },
        {
          $set: {
            "vehicleDetails.vehicleNumber": vehicle.vehicle_number,
            "vehicleDetails.makeModel": vehicle.vehicle_model,
            "vehicleDetails.vehicleType": vehicle.vehicle_type,
          },
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: "Vehicle updated successfully",
      data: vehicle,
    });
  } catch (error) {
    console.error("updateCustomerVehicle error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to update vehicle",
    });
  }
};

/**
 * DELETE /api/customer-portal/vehicles/:vehicleId
 */
export const deleteCustomerVehicle = async (req, res) => {
  try {
    const { vehicleId } = req.params;
    const vehicle = await Vehicle.findOne({
      _id: vehicleId,
      customer_id: req.customer._id,
    });

    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    const assignedTag = await QRTag.findOne({
      vehicle_id: vehicle._id,
      customer_id: req.customer._id,
    }).select("tagCode");

    if (assignedTag || vehicle.qr_code) {
      return res.status(400).json({
        success: false,
        message: `Vehicle ${vehicle.vehicle_number} has an assigned QR sticker (${
          assignedTag?.tagCode || vehicle.qr_code
        }) and cannot be deleted`,
      });
    }

    await Vehicle.deleteOne({ _id: vehicle._id, customer_id: req.customer._id });

    await CustomerDocument.updateMany(
      { vehicle_id: vehicle._id, customer_id: req.customer._id },
      { $set: { vehicle_id: null } }
    );

    return res.status(200).json({
      success: true,
      message: "Vehicle deleted successfully",
    });
  } catch (error) {
    console.error("deleteCustomerVehicle error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete vehicle",
      error: error.message,
    });
  }
};

/**
 * POST /api/customer-portal/emergency-contacts
 */
export const addPortalEmergencyContact = async (req, res) => {
  try {
    const existingCount = await EmergencyContact.countDocuments({
      customer_id: req.customer._id,
    });
    if (existingCount >= 3) {
      return res.status(400).json({
        success: false,
        message: "Maximum 3 emergency contacts allowed per customer",
      });
    }

    const {
      full_name,
      name,
      mobile_number,
      phone,
      alternate_mobile_number = "",
      address = "",
      relationship = "Friend",
      is_primary,
    } = req.body || {};

    const cleanName = String(full_name || name || "").trim();
    const cleanPhone = String(mobile_number || phone || "").trim();

    if (!cleanName || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: "Contact name and mobile number are required",
      });
    }

    const makePrimary = is_primary !== undefined ? Boolean(is_primary) : existingCount === 0;
    if (makePrimary) {
      await EmergencyContact.updateMany(
        { customer_id: req.customer._id },
        { $set: { is_primary: false } }
      );
    }

    const normalizedRelation = ALLOWED_RELATIONS.includes(relationship)
      ? relationship
      : "Friend";

    const contact = await EmergencyContact.create({
      customer_id: req.customer._id,
      full_name: cleanName,
      mobile_number: cleanPhone,
      alternate_mobile_number: String(alternate_mobile_number || "").trim(),
      address: String(address || "").trim(),
      relationship: normalizedRelation,
      is_primary: makePrimary,
      is_active: true,
    });

    return res.status(201).json({
      success: true,
      message: "Emergency contact added successfully",
      data: contact,
    });
  } catch (error) {
    console.error("addPortalEmergencyContact error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add emergency contact",
      error: error.message,
    });
  }
};

/**
 * PUT /api/customer-portal/emergency-contacts/:contactId
 */
export const updatePortalEmergencyContact = async (req, res) => {
  try {
    const { contactId } = req.params;
    const contact = await EmergencyContact.findOne({
      _id: contactId,
      customer_id: req.customer._id,
    });

    if (!contact) {
      return res.status(404).json({ success: false, message: "Emergency contact not found" });
    }

    const {
      full_name,
      name,
      mobile_number,
      phone,
      alternate_mobile_number,
      address,
      relationship,
      is_primary,
    } = req.body || {};

    if (is_primary) {
      await EmergencyContact.updateMany(
        { customer_id: req.customer._id, _id: { $ne: contact._id } },
        { $set: { is_primary: false } }
      );
      contact.is_primary = true;
    } else if (is_primary === false) {
      contact.is_primary = false;
    }

    const cleanName = full_name !== undefined ? full_name : name;
    const cleanPhone = mobile_number !== undefined ? mobile_number : phone;

    if (cleanName !== undefined && String(cleanName).trim()) {
      contact.full_name = String(cleanName).trim();
    }
    if (cleanPhone !== undefined && String(cleanPhone).trim()) {
      contact.mobile_number = String(cleanPhone).trim();
    }
    if (alternate_mobile_number !== undefined) {
      contact.alternate_mobile_number = String(alternate_mobile_number).trim();
    }
    if (address !== undefined) contact.address = String(address).trim();
    if (relationship !== undefined) {
      contact.relationship = ALLOWED_RELATIONS.includes(relationship) ? relationship : "Friend";
    }

    await contact.save();

    return res.status(200).json({
      success: true,
      message: "Emergency contact updated successfully",
      data: contact,
    });
  } catch (error) {
    console.error("updatePortalEmergencyContact error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update emergency contact",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/customer-portal/emergency-contacts/:contactId
 */
export const deletePortalEmergencyContact = async (req, res) => {
  try {
    const { contactId } = req.params;
    const deleted = await EmergencyContact.findOneAndDelete({
      _id: contactId,
      customer_id: req.customer._id,
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Emergency contact not found" });
    }

    if (deleted.is_primary) {
      const nextPrimary = await EmergencyContact.findOne({
        customer_id: req.customer._id,
      }).sort({ createdAt: 1 });
      if (nextPrimary) {
        nextPrimary.is_primary = true;
        await nextPrimary.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Emergency contact removed successfully",
    });
  } catch (error) {
    console.error("deletePortalEmergencyContact error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete emergency contact",
      error: error.message,
    });
  }
};

/**
 * GET /api/customer-portal/documents
 */
export const getCustomerDocuments = async (req, res) => {
  try {
    const { docType, vehicle_id } = req.query;
    const filter = { customer_id: req.customer._id, is_active: true };
    if (docType && docType !== "all" && CUSTOMER_DOCUMENT_TYPES.includes(docType)) {
      filter.docType = docType;
    }
    if (vehicle_id && vehicle_id !== "all") {
      filter.vehicle_id = vehicle_id;
    }

    const docs = await CustomerDocument.find(filter)
      .populate("vehicle_id", "vehicle_number vehicle_model vehicle_type")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: docs.map(formatDocumentRecord),
    });
  } catch (error) {
    console.error("getCustomerDocuments error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load documents",
      error: error.message,
    });
  }
};

/**
 * POST /api/customer-portal/documents
 */
export const createCustomerDocument = async (req, res) => {
  try {
    const {
      docType = "other",
      title,
      vehicle_id = null,
      documentNumber = "",
      providerName = "",
      issueDate = null,
      expiryDate = null,
      notes = "",
      fileName = "",
      mimeType = "",
      fileData = "",
    } = req.body || {};

    const cleanTitle = String(title || "").trim();
    if (!cleanTitle) {
      return res.status(400).json({
        success: false,
        message: "Document title is required",
      });
    }

    const normalizedType = CUSTOMER_DOCUMENT_TYPES.includes(docType) ? docType : "other";

    let validVehicleId = null;
    if (vehicle_id) {
      const ownedVehicle = await Vehicle.findOne({
        _id: vehicle_id,
        customer_id: req.customer._id,
      }).select("_id");
      if (!ownedVehicle) {
        return res.status(404).json({
          success: false,
          message: "Selected vehicle was not found in your account",
        });
      }
      validVehicleId = ownedVehicle._id;
    }

    let fileMeta = null;
    if (fileData) {
      fileMeta = await saveUploadedDocumentFile({
        customerId: req.customer._id,
        fileName,
        mimeType,
        fileData,
      });
    }

    const created = await CustomerDocument.create({
      customer_id: req.customer._id,
      vehicle_id: validVehicleId,
      docType: normalizedType,
      title: cleanTitle,
      documentNumber: String(documentNumber || "").trim(),
      providerName: String(providerName || "").trim(),
      issueDate: parseDateOrNull(issueDate),
      expiryDate: parseDateOrNull(expiryDate),
      notes: String(notes || "").trim(),
      fileName: fileMeta?.fileName || "",
      mimeType: fileMeta?.mimeType || "",
      fileSize: fileMeta?.fileSize || 0,
      storagePath: fileMeta?.storagePath || "",
      is_active: true,
    });

    const populated = await CustomerDocument.findById(created._id).populate(
      "vehicle_id",
      "vehicle_number vehicle_model vehicle_type"
    );

    return res.status(201).json({
      success: true,
      message: "Document saved successfully",
      data: formatDocumentRecord(populated),
    });
  } catch (error) {
    console.error("createCustomerDocument error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to save document",
    });
  }
};

/**
 * PUT /api/customer-portal/documents/:docId
 */
export const updateCustomerDocument = async (req, res) => {
  try {
    const { docId } = req.params;
    const doc = await CustomerDocument.findOne({
      _id: docId,
      customer_id: req.customer._id,
      is_active: true,
    });

    if (!doc) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    const {
      docType,
      title,
      vehicle_id,
      documentNumber,
      providerName,
      issueDate,
      expiryDate,
      notes,
      fileName,
      mimeType,
      fileData,
      removeFile,
    } = req.body || {};

    if (docType !== undefined && CUSTOMER_DOCUMENT_TYPES.includes(docType)) {
      doc.docType = docType;
    }
    if (title !== undefined) {
      const cleanTitle = String(title).trim();
      if (!cleanTitle) {
        return res.status(400).json({ success: false, message: "Document title cannot be empty" });
      }
      doc.title = cleanTitle;
    }
    if (vehicle_id !== undefined) {
      if (!vehicle_id) {
        doc.vehicle_id = null;
      } else {
        const ownedVehicle = await Vehicle.findOne({
          _id: vehicle_id,
          customer_id: req.customer._id,
        }).select("_id");
        if (!ownedVehicle) {
          return res.status(404).json({ success: false, message: "Selected vehicle not found" });
        }
        doc.vehicle_id = ownedVehicle._id;
      }
    }
    if (documentNumber !== undefined) doc.documentNumber = String(documentNumber).trim();
    if (providerName !== undefined) doc.providerName = String(providerName).trim();
    if (issueDate !== undefined) doc.issueDate = parseDateOrNull(issueDate);
    if (expiryDate !== undefined) doc.expiryDate = parseDateOrNull(expiryDate);
    if (notes !== undefined) doc.notes = String(notes).trim();

    if (fileData) {
      const fileMeta = await saveUploadedDocumentFile({
        customerId: req.customer._id,
        fileName,
        mimeType,
        fileData,
      });
      await removeStoredDocumentFile(doc.storagePath);
      doc.fileName = fileMeta.fileName;
      doc.mimeType = fileMeta.mimeType;
      doc.fileSize = fileMeta.fileSize;
      doc.storagePath = fileMeta.storagePath;
    } else if (removeFile) {
      await removeStoredDocumentFile(doc.storagePath);
      doc.fileName = "";
      doc.mimeType = "";
      doc.fileSize = 0;
      doc.storagePath = "";
    }

    await doc.save();

    const populated = await CustomerDocument.findById(doc._id).populate(
      "vehicle_id",
      "vehicle_number vehicle_model vehicle_type"
    );

    return res.status(200).json({
      success: true,
      message: "Document updated successfully",
      data: formatDocumentRecord(populated),
    });
  } catch (error) {
    console.error("updateCustomerDocument error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to update document",
    });
  }
};

/**
 * DELETE /api/customer-portal/documents/:docId
 */
export const deleteCustomerDocument = async (req, res) => {
  try {
    const { docId } = req.params;
    const deleted = await CustomerDocument.findOneAndDelete({
      _id: docId,
      customer_id: req.customer._id,
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    await removeStoredDocumentFile(deleted.storagePath);

    return res.status(200).json({
      success: true,
      message: "Document deleted successfully",
    });
  } catch (error) {
    console.error("deleteCustomerDocument error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete document",
      error: error.message,
    });
  }
};

/**
 * GET /api/customer-portal/documents/:docId/file
 * Authenticated stream for previewing or downloading a customer's uploaded document.
 */
export const downloadCustomerDocumentFile = async (req, res) => {
  try {
    const { docId } = req.params;
    const doc = await CustomerDocument.findOne({
      _id: docId,
      customer_id: req.customer._id,
      is_active: true,
    });

    if (!doc || !doc.storagePath) {
      return res.status(404).json({ success: false, message: "Document file not found" });
    }

    const fullPath = resolveSafeStorageFullPath(doc.storagePath);
    const fileBuffer = await fs.readFile(fullPath);

    res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${encodeURIComponent(doc.fileName || "document")}"`
    );
    return res.status(200).send(fileBuffer);
  } catch (error) {
    console.error("downloadCustomerDocumentFile error:", error);
    return res.status(404).json({
      success: false,
      message: "Unable to read document file",
    });
  }
};

/**
 * PATCH /api/customer-portal/alerts/:alertId/acknowledge
 * Marks an alert notification as acknowledged by the customer.
 */
export const acknowledgeCustomerAlert = async (req, res) => {
  try {
    const { alertId } = req.params;
    const alert = await AlertLog.findOne({
      _id: alertId,
      customer_id: req.customer._id,
    });

    if (!alert) {
      return res.status(404).json({
        success: false,
        message: "Alert notification not found",
      });
    }

    alert.ownerResponse = "Acknowledged by Owner";
    await alert.save();

    return res.status(200).json({
      success: true,
      message: "Alert marked as acknowledged",
      data: {
        _id: alert._id,
        ownerResponse: alert.ownerResponse,
        isAcknowledged: true,
      },
    });
  } catch (error) {
    console.error("acknowledgeCustomerAlert error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to acknowledge alert",
      error: error.message,
    });
  }
};
