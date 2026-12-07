import User from "../models/User.js";
import QRTag from "../models/QRTag.js";
import Customer from "../models/Customer.js";
import Vehicle from "../models/Vehicle.js";

export const AVAILABLE_TAG_STATUSES = ["available", "UNCLAIMED"];
export const SELLER_TAG_STATUSES = ["with_seller", "assigned", "ASSIGNED_TO_SELLER"];
export const ACTIVE_TAG_STATUSES = ["activated", "active", "ACTIVE", "ACTIVATED", "CLAIMED", "claimed"];
export const BLOCKED_TAG_STATUSES = ["blocked", "SUSPENDED", "INACTIVE"];

export const resolveTagPayment = (tag) => {
  const hasEndUser = Boolean(
    tag?.customer_id ||
      tag?.user ||
      tag?.vehicle_id ||
      tag?.vehicle ||
      tag?.vehicleDetails?.vehicleNumber
  );
  const normStatus = String(tag?.status || "").trim().toLowerCase();
  const isActivatedStatus =
    ["activated", "active", "claimed"].includes(normStatus) || Boolean(tag?.activatedAt);
  const hasRealTxn = Boolean(String(tag?.purchaseInfo?.transactionId || "").trim());

  const legacyPurchasePaid =
    (tag?.purchaseInfo?.isPaid === true || tag?.purchaseInfo?.paymentStatus === "PAID") &&
    (hasEndUser || isActivatedStatus || hasRealTxn || Boolean(tag?.soldBy));

  const rootPaid =
    (tag?.isPaid === true || tag?.paymentStatus === "PAID") &&
    (hasEndUser || isActivatedStatus || Boolean(tag?.soldBy) || hasRealTxn);

  const paid = rootPaid || legacyPurchasePaid;

  return {
    isPaid: paid,
    paymentStatus: paid ? "PAID" : "UNPAID",
  };
};

export const resolveTagActive = (tag) => {
  if (!tag) return false;
  if (BLOCKED_TAG_STATUSES.includes(tag.status)) return false;
  const normStatus = String(tag.status || "").trim().toLowerCase();
  if (["activated", "active", "claimed"].includes(normStatus)) return true;
  if (tag.activatedAt) return true;
  const hasVehicle = Boolean(
    tag.vehicle_id || tag.vehicle || tag.vehicleDetails?.vehicleNumber
  );
  const { isPaid } = resolveTagPayment(tag);
  return isPaid && hasVehicle;
};

export const canActivateQrRole = (roleKey) => {
  return !["seller", "customer"].includes(roleKey);
};

export const parseTagCode = (tagCode = "") => {
  const match = String(tagCode).trim().toUpperCase().match(/^([A-Z]+)-(\d+)$/);
  if (!match) return { prefix: "", serialNumber: null };
  return { prefix: match[1], serialNumber: Number(match[2]) };
};

export const buildTagRangeQuery = ({ prefix, start, end, statusFilter }) => {
  const cleanPrefix = String(prefix || "").trim().toUpperCase();
  const qty = end - start + 1;
  const expectedTagCodes = [];
  if (qty > 0 && qty <= 5000 && cleanPrefix) {
    for (let s = start; s <= end; s++) {
      expectedTagCodes.push(`${cleanPrefix}-${s}`);
    }
  }

  const serialFilter = cleanPrefix
    ? { prefix: cleanPrefix, serialNumber: { $gte: start, $lte: end } }
    : { serialNumber: { $gte: start, $lte: end } };

  return {
    ...statusFilter,
    $or: [
      serialFilter,
      ...(expectedTagCodes.length > 0 ? [{ tagCode: { $in: expectedTagCodes } }] : []),
    ],
  };
};

/**
 * Normalize a mobile number string into digits only.
 */
export const normalizeMobileDigits = (value = "") => {
  return String(value || "").replace(/\D/g, "");
};

/**
 * Build a MongoDB query that matches a mobile number across common formatting variations.
 */
export const buildMobileQuery = (mobile) => {
  const trimmed = String(mobile || "").trim();
  if (!trimmed) return null;

  const digits = normalizeMobileDigits(trimmed);
  const conditions = [{ mobile_number: trimmed }];

  if (digits.length >= 10) {
    const last10 = digits.slice(-10);
    const spacedPattern = last10.split("").join("[\\s\\-]*");
    conditions.push({
      mobile_number: {
        $regex: new RegExp(`^(?:\\+?91[\\s\\-]*|0)?${spacedPattern}$`),
      },
    });
  } else if (digits.length > 0 && digits !== trimmed) {
    conditions.push({ mobile_number: digits });
  }

  return conditions.length === 1 ? conditions[0] : { $or: conditions };
};

/**
 * Find a User matching the given mobile number (formatting-agnostic).
 */
export const findUserByMobile = async (mobile, extraFilter = {}) => {
  const mobileQuery = buildMobileQuery(mobile);
  if (!mobileQuery) return null;
  const query =
    Object.keys(extraFilter).length > 0
      ? { $and: [mobileQuery, extraFilter] }
      : mobileQuery;
  return await User.findOne(query);
};

/**
 * Safely creates a User document, auto-healing an orphaned phone_1 or non-sparse email_1 index if encountered.
 */
export const createUserSafely = async (payload) => {
  try {
    return await User.create(payload);
  } catch (err) {
    if (err?.code === 11000 && err?.keyPattern?.phone) {
      await User.collection.dropIndex("phone_1").catch(() => {});
      return await User.create(payload);
    }
    if (err?.code === 11000 && err?.keyPattern?.email && !payload?.email) {
      await User.collection.dropIndex("email_1").catch(() => {});
      await User.collection.createIndex({ email: 1 }, { unique: true, sparse: true }).catch(() => {});
      return await User.create(payload);
    }
    throw err;
  }
};

/**
 * Returns partner user IDs visible to the logged-in user based on role.
 * null means unrestricted (all records).
 */
export const getScopedUserIds = async (req) => {
  const roleKey = req.roleKey;
  const userId = req.user?._id;

  if (!userId) return [];
  if (["super_admin", "admin", "ops_manager", "support_lead", "finance"].includes(roleKey)) {
    return null;
  }

  if (roleKey === "seller_admin") {
    const childSellers = await User.find({ parentUserId: userId }).select("_id");
    return [userId, ...childSellers.map((s) => s._id)];
  }

  if (roleKey === "seller") {
    return [userId];
  }

  return [];
};

/**
 * Returns a Mongo filter for QRTag documents based on role scoping.
 */
export const getScopedTagFilter = async (req) => {
  const scopedIds = await getScopedUserIds(req);
  if (scopedIds === null) return {};
  return { assignedTo: { $in: scopedIds } };
};

/**
 * Returns scoped customer IDs and vehicle IDs derived from scoped QR tags.
 * null means unrestricted.
 */
export const getScopedAssetIds = async (req) => {
  const scopedIds = await getScopedUserIds(req);
  if (scopedIds === null) return null;

  const [tags, registeredCustomers] = await Promise.all([
    QRTag.find({ assignedTo: { $in: scopedIds } }).select(
      "_id tagCode customer_id vehicle_id"
    ),
    Customer.find({ registeredBy: { $in: scopedIds } }).select("_id"),
  ]);

  const registeredCustomerIds = registeredCustomers.map((c) => c._id);
  const tagCustomerIds = tags.map((t) => t.customer_id).filter(Boolean);
  const customerIdMap = new Map();
  for (const cid of [...tagCustomerIds, ...registeredCustomerIds]) {
    customerIdMap.set(String(cid), cid);
  }
  const combinedCustomerIds = Array.from(customerIdMap.values());

  const ownedVehicles =
    combinedCustomerIds.length > 0
      ? await Vehicle.find({ customer_id: { $in: combinedCustomerIds } }).select("_id")
      : [];

  const vehicleIdMap = new Map();
  for (const vid of [
    ...tags.map((t) => t.vehicle_id).filter(Boolean),
    ...ownedVehicles.map((v) => v._id),
  ]) {
    vehicleIdMap.set(String(vid), vid);
  }

  return {
    tagIds: tags.map((t) => t._id),
    tagCodes: tags.map((t) => t.tagCode),
    customerIds: combinedCustomerIds,
    vehicleIds: Array.from(vehicleIdMap.values()),
  };
};

export const formatDateYMD = (date) => {
  if (!date) return "—";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toISOString().split("T")[0];
};

export const formatDateTime = (date) => {
  if (!date) return "—";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

export const sendCsv = (res, filename, headers, rows) => {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? "" : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ];

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.status(200).send(csvLines.join("\n"));
};
