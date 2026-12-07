import crypto from "node:crypto";
import QRTag from "../models/QRTag.js";
import Vehicle from "../models/Vehicle.js";
import EmergencyContact from "../models/EmergencyContact.js";
import ScanLog from "../models/ScanLog.js";
import AlertLog from "../models/AlertLog.js";
import CallRecord from "../models/CallRecord.js";
import SystemSetting from "../models/SystemSetting.js";
import {
  BLOCKED_TAG_STATUSES,
  resolveTagActive,
} from "../lib/roleScope.js";
import { extractScannedTagIdentifier } from "./adminController/userAdminController.js";

export const SCAN_ALERT_OPTIONS = [
  {
    key: "no_parking",
    label: "No Parking",
    title: "No Parking / Wrong Parking",
    description: "Vehicle is parked in a no-parking zone or blocking another vehicle.",
    priority: "normal",
  },
  {
    key: "emergency_alert",
    label: "Emergency Alert",
    title: "Emergency Alert",
    description: "Urgent emergency, accident, or medical assistance needed.",
    priority: "high",
  },
  {
    key: "door_open",
    label: "Door Open",
    title: "Door / Window Open",
    description: "Vehicle door, trunk, or window glass is left open.",
    priority: "normal",
  },
  {
    key: "lights_on",
    label: "Headlights ON",
    title: "Headlights Left ON",
    description: "Vehicle headlights or parking lights are still ON.",
    priority: "low",
  },
  {
    key: "towing_warning",
    label: "Towing Warning",
    title: "Vehicle Being Towed",
    description: "Traffic police or towing crane is near this vehicle.",
    priority: "high",
  },
];

const maskPhoneNumber = (phone = "") => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 4) return "Protected Number";
  return `******${digits.slice(-4)}`;
};

const maskOwnerName = (name = "") => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Vehicle Owner";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
};

const formatTelUri = (phone = "") => {
  const raw = String(phone || "").trim();
  const hasPlus = raw.startsWith("+");
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return `tel:${hasPlus ? "+" : ""}${digits}`;
};

const findTagForPublicScan = async (rawCode) => {
  const { tagCode, qrToken } = extractScannedTagIdentifier(rawCode);
  if (!tagCode && !qrToken) return null;

  let tag = await QRTag.findOne({
    $or: [
      ...(tagCode ? [{ tagCode }] : []),
      ...(qrToken ? [{ qrToken }] : []),
    ],
  })
    .populate("customer_id", "full_name name mobile_number alternate_mobile_number city is_active")
    .populate("vehicle_id", "vehicle_number vehicle_type vehicle_model vehicle_color is_active");

  if (!tag && tagCode) {
    const vehicle = await Vehicle.findOne({ qr_code: tagCode, is_active: true }).populate(
      "customer_id",
      "full_name name mobile_number alternate_mobile_number city is_active"
    );
    if (vehicle) {
      tag = {
        _id: null,
        tagCode,
        status: "activated",
        isPaid: true,
        paymentStatus: "PAID",
        vehicle_id: vehicle,
        customer_id: vehicle.customer_id,
        vehicleDetails: {
          vehicleNumber: vehicle.vehicle_number,
          vehicleType: vehicle.vehicle_type,
          makeModel: vehicle.vehicle_model,
        },
        isLegacyVehicleLookup: true,
      };
    }
  }

  return tag;
};

/**
 * GET /api/scan/:code
 * Public endpoint for anyone scanning a RideTag QR sticker.
 */
export const getPublicScanInfo = async (req, res) => {
  try {
    const tag = await findTagForPublicScan(req.params.code);
    if (!tag) {
      return res.status(404).json({
        success: false,
        message: "QR sticker not found in RideTag system.",
      });
    }

    const customer = tag.customer_id;
    const vehicle = tag.vehicle_id;

    if (BLOCKED_TAG_STATUSES.includes(tag.status) || customer?.is_active === false) {
      return res.status(200).json({
        success: true,
        data: {
          tagCode: tag.tagCode,
          isActive: false,
          isBlocked: true,
          message: "This RideTag QR sticker is currently blocked or inactive.",
        },
      });
    }

    const isActivated = tag.isLegacyVehicleLookup ? true : resolveTagActive(tag);
    if (!isActivated || !customer) {
      return res.status(200).json({
        success: true,
        data: {
          tagCode: tag.tagCode,
          isActive: false,
          isBlocked: false,
          message: "This RideTag QR sticker is not activated yet.",
        },
      });
    }

    const emergencyCount = await EmergencyContact.countDocuments({
      customer_id: customer._id,
      is_active: true,
    });

    const vehicleNumber =
      vehicle?.vehicle_number || tag.vehicleDetails?.vehicleNumber || "Registered Vehicle";
    const vehicleModel =
      vehicle?.vehicle_model || tag.vehicleDetails?.makeModel || "";
    const vehicleType =
      vehicle?.vehicle_type || tag.vehicleDetails?.vehicleType || "Car";

    return res.status(200).json({
      success: true,
      data: {
        tagCode: tag.tagCode,
        isActive: true,
        isBlocked: false,
        ownerName: maskOwnerName(customer.full_name || customer.name),
        maskedPhone: maskPhoneNumber(customer.mobile_number),
        vehicleNumber,
        vehicleModel,
        vehicleType,
        hasEmergencyContact: emergencyCount > 0,
        options: SCAN_ALERT_OPTIONS,
      },
    });
  } catch (error) {
    console.error("getPublicScanInfo error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load QR scan details",
      error: error.message,
    });
  }
};

/**
 * POST /api/scan/:code/notify
 * Logs an unknown user's selected reason and initiates an owner call/alert.
 */
export const triggerPublicScanCall = async (req, res) => {
  try {
    const tag = await findTagForPublicScan(req.params.code);
    if (!tag) {
      return res.status(404).json({
        success: false,
        message: "QR sticker not found.",
      });
    }

    const customer = tag.customer_id;
    const vehicle = tag.vehicle_id;

    if (BLOCKED_TAG_STATUSES.includes(tag.status) || customer?.is_active === false) {
      return res.status(403).json({
        success: false,
        message: "This QR sticker is blocked or deactivated.",
      });
    }

    const isActivated = tag.isLegacyVehicleLookup ? true : resolveTagActive(tag);
    if (!isActivated || !customer) {
      return res.status(400).json({
        success: false,
        message: "This QR sticker is not activated yet.",
      });
    }

    const {
      reasonKey = "",
      reason = "",
      location = "",
      note = "",
    } = req.body || {};

    const matchedOption = SCAN_ALERT_OPTIONS.find(
      (opt) =>
        opt.key === String(reasonKey).trim().toLowerCase() ||
        opt.label.toLowerCase() === String(reason).trim().toLowerCase() ||
        opt.title.toLowerCase() === String(reason).trim().toLowerCase()
    );

    const resolvedReason = matchedOption?.title || String(reason || "").trim();
    if (!resolvedReason) {
      return res.status(400).json({
        success: false,
        message: "Please select an alert option (e.g., No Parking, Emergency Alert, Door Open).",
      });
    }

    const targetPhone = customer.mobile_number || customer.alternate_mobile_number || "";
    const callUrl = formatTelUri(targetPhone);
    if (!callUrl) {
      return res.status(400).json({
        success: false,
        message: "Owner contact number is not available for this tag.",
      });
    }

    const [generalSetting, emergencyList] = await Promise.all([
      SystemSetting.findOne({ key: "general" }),
      EmergencyContact.find({ customer_id: customer._id, is_active: true })
        .sort({ is_primary: -1, createdAt: 1 })
        .limit(3),
    ]);
    const primaryEmergency = emergencyList[0] || null;

    const virtualBridgeNumber =
      generalSetting?.data?.helplinePhone || "+91 22 6912 3456";
    const vehicleNo =
      vehicle?.vehicle_number || tag.vehicleDetails?.vehicleNumber || "UNASSIGNED";
    const vehicleName =
      vehicle?.vehicle_model ||
      tag.vehicleDetails?.makeModel ||
      vehicle?.vehicle_type ||
      "Registered Vehicle";
    const maskedOwnerPhone = maskPhoneNumber(targetPhone);
    const cleanLocation =
      String(location || "").trim() || customer.city || "Scanned Location";
    const userAgent = String(req.headers["user-agent"] || "Mobile Browser").slice(0, 80);

    const uniqueSuffix = `${Date.now().toString().slice(-5)}${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;
    const scanCode = `SCAN-${uniqueSuffix}`;
    const alertCode = `ALT-${uniqueSuffix}`;
    const callCode = `CALL-${uniqueSuffix}`;

    const reasonText = note
      ? `${resolvedReason} (${String(note).trim().slice(0, 120)})`
      : resolvedReason;

    const scanLog = await ScanLog.create({
      scanCode,
      tag_id: tag._id || null,
      tagCode: tag.tagCode,
      vehicle_id: vehicle?._id || null,
      vehicleNo,
      vehicleName,
      customer_id: customer._id,
      reason: reasonText,
      location: cleanLocation,
      scannerCity: cleanLocation,
      device: userAgent.includes("Mobile") ? "Mobile Browser" : "Web Browser",
      outcome: "Call Initiated",
      status: "Owner Notified",
      scannedAt: new Date(),
    });

    await Promise.all([
      AlertLog.create({
        alertCode,
        scan_id: scanLog._id,
        tagCode: tag.tagCode,
        vehicleNo,
        customer_id: customer._id,
        alertType: resolvedReason,
        channel: "Masked Call + Alert",
        recipient: maskedOwnerPhone,
        deliveryStatus: "Delivered",
        ownerResponse: "Call Initiated",
        sentAt: new Date(),
      }),
      CallRecord.create({
        callCode,
        scan_id: scanLog._id,
        tagCode: tag.tagCode,
        vehicleNo,
        customer_id: customer._id,
        virtualBridgeNumber,
        durationSeconds: 0,
        callDuration: "Call Initiated",
        status: "Connected",
        cost: 0,
        callTime: new Date(),
      }),
      tag._id
        ? QRTag.updateOne({ _id: tag._id }, { $inc: { totalScans: 1 } })
        : Promise.resolve(),
    ]);

    const emergencyContactsPayload =
      matchedOption?.key === "emergency_alert"
        ? emergencyList
            .filter((ec) => Boolean(formatTelUri(ec.mobile_number)))
            .map((ec) => ({
              name: ec.full_name || ec.name || "Emergency Contact",
              relationship: ec.relationship || "Emergency",
              maskedPhone: maskPhoneNumber(ec.mobile_number),
              callUrl: formatTelUri(ec.mobile_number),
            }))
        : [];

    const emergencyCallUrl = emergencyContactsPayload[0]?.callUrl || "";

    return res.status(201).json({
      success: true,
      message: `Alert logged for ${resolvedReason}. Connecting call to vehicle owner...`,
      data: {
        scanCode,
        alertCode,
        callCode,
        tagCode: tag.tagCode,
        vehicleNumber: vehicleNo,
        reason: resolvedReason,
        maskedOwnerPhone,
        virtualBridgeNumber,
        callUrl,
        ...(emergencyCallUrl
          ? {
              emergencyCallUrl,
              emergencyContactName: primaryEmergency.full_name || primaryEmergency.name || "Emergency Contact",
              emergencyMaskedPhone: maskPhoneNumber(primaryEmergency.mobile_number),
              emergencyContacts: emergencyContactsPayload,
            }
          : {}),
      },
    });
  } catch (error) {
    console.error("triggerPublicScanCall error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to initiate owner call",
      error: error.message,
    });
  }
};
