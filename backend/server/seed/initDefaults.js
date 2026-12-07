import PricingPlan from "../models/PricingPlan.js";
import NotificationTemplate from "../models/NotificationTemplate.js";
import SystemSetting from "../models/SystemSetting.js";
import User from "../models/User.js";
import Customer from "../models/Customer.js";
import QRTag from "../models/QRTag.js";

const DEFAULT_PLANS = [
  {
    code: "PLAN-1M",
    name: "Monthly Flexi Plan",
    badge: "Flexible",
    isPopular: false,
    price: 49,
    mrp: 99,
    durationMonths: 1,
    durationLabel: "1 Month (30 Days)",
    qrCount: 1,
    isActive: true,
  },
  {
    code: "PLAN-1YR",
    name: "1 Year Smart Protection",
    badge: "Most Popular",
    isPopular: true,
    price: 299,
    mrp: 499,
    durationMonths: 12,
    durationLabel: "1 Year (365 Days)",
    qrCount: 1,
    isActive: true,
  },
  {
    code: "PLAN-COUPLE",
    name: "Couple Combo Pack",
    badge: "2 QR Tags",
    isPopular: false,
    price: 499,
    mrp: 899,
    durationMonths: 12,
    durationLabel: "1 Year (365 Days)",
    qrCount: 2,
    isActive: true,
  },
  {
    code: "PLAN-FAMILY",
    name: "Family Combo Pack",
    badge: "Best Value",
    isPopular: false,
    price: 899,
    mrp: 1599,
    durationMonths: 12,
    durationLabel: "1 Year (365 Days)",
    qrCount: 4,
    isActive: true,
  },
  {
    code: "PLAN-REPLACE",
    name: "Replacement Sticker",
    badge: "Add-on",
    isPopular: false,
    price: 99,
    mrp: 199,
    durationMonths: 0,
    durationLabel: "Existing Plan Validity",
    qrCount: 1,
    isActive: true,
  },
];

const DEFAULT_TEMPLATES = [
  {
    templateCode: "TPL-01",
    title: "Wrong Parking Alert",
    channel: "WhatsApp & SMS",
    dltTemplateId: "DLT_PARK_101",
    message:
      "Hello! Your vehicle {{vehicle_no}} is parked in a no-parking zone or blocking another vehicle at {{location}}. Please move it to avoid towing.",
    status: "Active",
  },
  {
    templateCode: "TPL-02",
    title: "Headlights Left ON Alert",
    channel: "WhatsApp & SMS",
    dltTemplateId: "DLT_LGT_102",
    message:
      "Alert: Your vehicle {{vehicle_no}} headlights or parking lights are currently ON. Please turn them off to prevent battery drain.",
    status: "Active",
  },
  {
    templateCode: "TPL-03",
    title: "Emergency Towing Warning",
    channel: "SMS Priority Broadcast",
    dltTemplateId: "DLT_TOW_103",
    message:
      "URGENT: Vehicle {{vehicle_no}} is reported being towed by traffic police near {{location}}. Call authorities immediately.",
    status: "Active",
  },
  {
    templateCode: "TPL-04",
    title: "Window Glass Open Alert",
    channel: "WhatsApp",
    dltTemplateId: "DLT_WIN_104",
    message:
      "Notice: A window of your vehicle {{vehicle_no}} has been spotted open at {{location}}. Please check and secure your vehicle.",
    status: "Active",
  },
];

/**
 * Ensures initial non-role/non-user app config defaults exist when collections are empty.
 * Roles and Super Admin accounts are never auto-seeded.
 */
export const ensureDefaults = async () => {
  // Drop orphaned legacy phone_1 unique index if present on users/customers collections
  for (const Model of [User, Customer]) {
    try {
      const indexes = await Model.collection.indexes();
      if (indexes.some((idx) => idx.name === "phone_1")) {
        await Model.collection.dropIndex("phone_1");
        console.log(`Dropped stale phone_1 index from ${Model.collection.collectionName}`);
      }
      if (Model === User) {
        const emailIdx = indexes.find((idx) => idx.name === "email_1");
        if (emailIdx && !emailIdx.sparse) {
          await Model.collection.dropIndex("email_1");
          await User.collection.createIndex({ email: 1 }, { unique: true, sparse: true });
          console.log("Recreated sparse email_1 index on users");
        }
      }
    } catch {
      // Ignore if collection does not exist yet
    }
  }

  // Backfill prefix & serialNumber on any legacy QRTag documents (e.g. MH-1009)
  try {
    const tagsMissingMeta = await QRTag.find({
      $or: [
        { serialNumber: null },
        { serialNumber: { $exists: false } },
        { prefix: null },
        { prefix: "" },
        { prefix: { $exists: false } },
      ],
    }).select("_id tagCode prefix serialNumber");
    if (tagsMissingMeta.length > 0) {
      const ops = tagsMissingMeta
        .map((t) => {
          const code = String(t.tagCode || "").trim().toUpperCase();
          const match = code.match(/^([A-Z]+)-(\d+)$/) || code.match(/(\d+)$/);
          if (!match) return null;
          const prefix = match[2] ? match[1] : code.split("-")[0] || "RT";
          const serialNumber = Number(match[2] || match[1]);
          return {
            updateOne: {
              filter: { _id: t._id },
              update: { $set: { prefix, serialNumber } },
            },
          };
        })
        .filter(Boolean);
      if (ops.length > 0) {
        await QRTag.bulkWrite(ops);
      }
    }
  } catch {
    // Ignore if collection does not exist yet
  }

  if ((await PricingPlan.countDocuments()) === 0) {
    await PricingPlan.insertMany(DEFAULT_PLANS);
  }

  if ((await NotificationTemplate.countDocuments()) === 0) {
    await NotificationTemplate.insertMany(DEFAULT_TEMPLATES);
  }

  if (!(await SystemSetting.findOne({ key: "general" }))) {
    await SystemSetting.create({
      key: "general",
      data: {
        platformName: "RideTag",
        tagline: "Smart Vehicle Protection & Emergency QR Platform",
        supportEmail: "support@ridetag.in",
        helplinePhone: "+91 80000 12345",
        websiteUrl: "https://ridetag.in",
        companyAddress:
          "RideTag Technologies Pvt Ltd, Andheri East, Mumbai, Maharashtra 400069",
        commissionRatePerTag: 30,
      },
    });
  }

  if (!(await SystemSetting.findOne({ key: "gateways" }))) {
    await SystemSetting.create({
      key: "gateways",
      data: {
        smsProvider: "msg91",
        smsAuthKey: "",
        smsSenderId: "RIDETG",
        whatsappToken: "",
        whatsappPhoneId: "",
        paymentProvider: "razorpay",
        razorpayKeyId: "",
        razorpaySecret: "",
      },
    });
  }
};
