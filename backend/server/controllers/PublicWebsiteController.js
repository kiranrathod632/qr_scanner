import PricingPlan from "../models/PricingPlan.js";
import Customer from "../models/Customer.js";
import Vehicle from "../models/Vehicle.js";
import EmergencyContact from "../models/EmergencyContact.js";
import Role from "../models/Role.js";
import QRTag from "../models/QRTag.js";
import {
  ACTIVE_TAG_STATUSES,
  BLOCKED_TAG_STATUSES,
  resolveTagPayment,
} from "../lib/roleScope.js";
import { extractScannedTagIdentifier } from "./adminController/userAdminController.js";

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

/**
 * GET /api/public/plans
 * Returns active pricing plans for the public customer website.
 */
export const getPublicPlans = async (req, res) => {
  try {
    const plans = await PricingPlan.find({ isActive: true }).sort({
      price: 1,
      createdAt: 1,
    });
    return res.status(200).json({
      success: true,
      data: plans.map((p) => ({
        _id: p._id,
        code: p.code,
        name: p.name,
        badge: p.badge,
        isPopular: p.isPopular,
        price: p.price,
        mrp: p.mrp,
        durationMonths: p.durationMonths,
        durationLabel: p.durationLabel,
        qrCount: p.qrCount,
      })),
    });
  } catch (error) {
    console.error("getPublicPlans error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load pricing plans",
      error: error.message,
    });
  }
};

/**
 * POST /api/public/customer-register
 * Allows a vehicle owner to register directly from the public website with up to 3 emergency contacts.
 */
export const registerPublicCustomer = async (req, res) => {
  try {
    const {
      full_name,
      name,
      mobile_number,
      phone,
      email = "",
      city = "",
      blood_group = "",
      address = "",
      vehicle_number = "",
      vehicle_type = "Car",
      vehicle_model = "",
      tagCode = "",
      emergency_contacts,
      emergency_contact_name = "",
      emergency_contact_number = "",
      emergency_contact_relationship = "Friend",
    } = req.body || {};

    const cleanName = String(full_name || name || "").trim();
    const cleanPhone = String(mobile_number || phone || "").trim();

    if (!cleanName || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: "Full name and mobile number are required",
      });
    }

    const existingCustomer = await Customer.findOne({ mobile_number: cleanPhone });
    if (existingCustomer) {
      return res.status(409).json({
        success: false,
        message: "This mobile number is already registered",
      });
    }

    const rawContactsInput = Array.isArray(emergency_contacts)
      ? emergency_contacts
      : emergency_contact_number || emergency_contact_name
      ? [
          {
            full_name: emergency_contact_name,
            mobile_number: emergency_contact_number,
            relationship: emergency_contact_relationship,
            is_primary: true,
          },
        ]
      : [];

    const validContactsInput = rawContactsInput.filter(
      (c) =>
        String(c?.mobile_number || c?.phone || "").trim() ||
        String(c?.full_name || c?.name || "").trim()
    );

    if (validContactsInput.length > 3) {
      return res.status(400).json({
        success: false,
        message: "Maximum 3 emergency contacts allowed per customer",
      });
    }

    let linkedTag = null;
    if (String(tagCode || "").trim()) {
      const { tagCode: parsedCode, qrToken } = extractScannedTagIdentifier(tagCode);
      linkedTag = await QRTag.findOne({
        $or: [
          ...(parsedCode ? [{ tagCode: parsedCode }] : []),
          ...(qrToken ? [{ qrToken }] : []),
        ],
      });

      if (!linkedTag) {
        return res.status(404).json({
          success: false,
          message: "Entered QR sticker code was not found",
        });
      }

      if (linkedTag.customer_id) {
        return res.status(409).json({
          success: false,
          message: `QR tag ${linkedTag.tagCode} is already registered to another customer`,
        });
      }

      if (BLOCKED_TAG_STATUSES.includes(linkedTag.status)) {
        return res.status(400).json({
          success: false,
          message: `QR tag ${linkedTag.tagCode} is blocked and cannot be linked`,
        });
      }
    }

    const customerRole = await Role.findOne({
      $or: [{ key: "customer" }, { name: /^customer$/i }],
    });

    const customer = await Customer.create({
      full_name: cleanName,
      mobile_number: cleanPhone,
      email: String(email || "").toLowerCase().trim(),
      blood_group: String(blood_group || "").trim(),
      address: String(address || "").trim(),
      city: String(city || "").trim(),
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

    let emergencyCount = 0;
    if (validContactsInput.length > 0) {
      const contactsToCreate = validContactsInput.map((ec, idx) => {
        const rel = String(ec.relationship || "Friend").trim();
        return {
          customer_id: customer._id,
          full_name: String(ec.full_name || ec.name || "").trim() || "Emergency Contact",
          mobile_number: String(ec.mobile_number || ec.phone || "").trim() || cleanPhone,
          relationship: ALLOWED_RELATIONS.includes(rel) ? rel : "Friend",
          is_primary: ec.is_primary !== undefined ? Boolean(ec.is_primary) : idx === 0,
          is_active: true,
        };
      });
      await EmergencyContact.insertMany(contactsToCreate);
      emergencyCount = contactsToCreate.length;
    }

    if (linkedTag) {
      linkedTag.customer_id = customer._id;
      if (createdVehicle) {
        linkedTag.vehicle_id = createdVehicle._id;
        linkedTag.vehicleDetails = {
          ...(linkedTag.vehicleDetails || {}),
          vehicleNumber: createdVehicle.vehicle_number,
          makeModel: createdVehicle.vehicle_model,
          vehicleType: createdVehicle.vehicle_type,
        };
      }
      linkedTag.claimedAt = new Date();
      if (!ACTIVE_TAG_STATUSES.includes(linkedTag.status)) {
        linkedTag.status = resolveTagPayment(linkedTag).isPaid ? "activated" : "assigned";
      }
      if (linkedTag.status === "activated" && !linkedTag.activatedAt) {
        linkedTag.activatedAt = new Date();
      }
      await linkedTag.save();
    }

    return res.status(201).json({
      success: true,
      message: linkedTag
        ? `Registration complete and linked to QR ${linkedTag.tagCode}`
        : "Registration complete! Your vehicle profile is saved.",
      data: {
        _id: customer._id,
        id: `CUST-${String(customer._id).slice(-4).toUpperCase()}`,
        name: customer.full_name,
        phone: customer.mobile_number,
        vehicleNo: createdVehicle?.vehicle_number || "—",
        tagId: linkedTag?.tagCode || "—",
        emergencyCount,
      },
    });
  } catch (error) {
    console.error("registerPublicCustomer error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to complete registration",
      error: error.message,
    });
  }
};
