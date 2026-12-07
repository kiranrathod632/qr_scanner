import Vehicle from "../../models/Vehicle.js";
import QRTag from "../../models/QRTag.js";
import EmergencyContact from "../../models/EmergencyContact.js";
import { formatDateYMD, getScopedAssetIds } from "../../lib/roleScope.js";

const normalizeVehicleType = (rawType = "") => {
  const lower = String(rawType).toLowerCase();
  if (lower.includes("bike") || lower.includes("2w") || lower.includes("scooter")) {
    return { type: "bike", typeLabel: "Bike (2W)" };
  }
  if (lower.includes("commercial") || lower.includes("truck") || lower.includes("van")) {
    return { type: "commercial", typeLabel: "Commercial" };
  }
  return { type: "car", typeLabel: "Car (4W)" };
};

/**
 * GET /api/admin/vehicles
 */
export const getAdminVehicles = async (req, res) => {
  try {
    const { type = "all", search = "" } = req.query;
    const assetScope = await getScopedAssetIds(req);
    const filter = assetScope === null ? {} : { _id: { $in: assetScope.vehicleIds } };

    const vehicles = await Vehicle.find(filter)
      .populate("customer_id", "full_name name mobile_number blood_group")
      .sort({ createdAt: -1 });

    const vehicleIds = vehicles.map((v) => v._id);
    const tags = await QRTag.find({ vehicle_id: { $in: vehicleIds } }).select("vehicle_id tagCode");
    const tagByVehicle = new Map(tags.map((t) => [String(t.vehicle_id), t.tagCode]));

    let rows = vehicles.map((v) => {
      const normalized = normalizeVehicleType(v.vehicle_type);
      const owner = v.customer_id;
      return {
        _id: v._id,
        id: `VEH-${String(v._id).slice(-4).toUpperCase()}`,
        vehicleNo: v.vehicle_number || "—",
        type: normalized.type,
        typeLabel: normalized.typeLabel,
        brand: v.vehicle_brand || "",
        model: v.vehicle_model || v.vehicle_type || "—",
        ownerName: owner?.full_name || owner?.name || "—",
        ownerPhone: owner?.mobile_number || "—",
        tagId: tagByVehicle.get(String(v._id)) || v.qr_code || "Unlinked",
        registeredDate: formatDateYMD(v.createdAt),
        status: v.is_active ? "Active" : "Inactive",
      };
    });

    if (type !== "all") {
      rows = rows.filter((r) => r.type === type);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.vehicleNo.toLowerCase().includes(q) ||
          r.model.toLowerCase().includes(q) ||
          r.ownerName.toLowerCase().includes(q) ||
          r.tagId.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("getAdminVehicles error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch vehicles",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/emergency-contacts
 */
export const getAdminEmergencyContacts = async (req, res) => {
  try {
    const { search = "" } = req.query;
    const assetScope = await getScopedAssetIds(req);
    const vehicleFilter = assetScope === null ? {} : { _id: { $in: assetScope.vehicleIds } };

    const vehicles = await Vehicle.find(vehicleFilter)
      .populate("customer_id", "full_name name mobile_number blood_group")
      .sort({ createdAt: -1 });

    const customerIds = vehicles.map((v) => v.customer_id?._id).filter(Boolean);
    const vehicleIds = vehicles.map((v) => v._id);

    const [contacts, tags] = await Promise.all([
      EmergencyContact.find({ customer_id: { $in: customerIds } }).sort({
        is_primary: -1,
        createdAt: 1,
      }),
      QRTag.find({ vehicle_id: { $in: vehicleIds } }).select("vehicle_id tagCode"),
    ]);

    const contactsByCustomer = new Map();
    for (const c of contacts) {
      const key = String(c.customer_id);
      if (!contactsByCustomer.has(key)) contactsByCustomer.set(key, []);
      contactsByCustomer.get(key).push(c);
    }
    const tagByVehicle = new Map(tags.map((t) => [String(t.vehicle_id), t.tagCode]));

    let rows = vehicles
      .filter((v) => v.customer_id)
      .map((v) => {
        const cust = v.customer_id;
        const custContacts = contactsByCustomer.get(String(cust._id)) || [];
        const primary = custContacts[0];
        const secondary = custContacts[1];
        const tertiary = custContacts[2];

        return {
          _id: v._id,
          id: `EMG-${String(v._id).slice(-4).toUpperCase()}`,
          vehicleNo: v.vehicle_number || "—",
          ownerName: cust.full_name || cust.name || "—",
          tagId: tagByVehicle.get(String(v._id)) || v.qr_code || "—",
          primaryContact: primary
            ? {
                name: `${primary.full_name || primary.name} (${primary.relationship || "Primary"})`,
                phone: primary.mobile_number,
                relation: primary.relationship || "Primary",
              }
            : { name: "Not configured", phone: "—", relation: "—" },
          secondaryContact: secondary
            ? {
                name: `${secondary.full_name || secondary.name} (${secondary.relationship || "Secondary"})`,
                phone: secondary.mobile_number,
                relation: secondary.relationship || "Secondary",
              }
            : { name: "Not configured", phone: "—", relation: "—" },
          tertiaryContact: tertiary
            ? {
                name: `${tertiary.full_name || tertiary.name} (${tertiary.relationship || "Emergency 3"})`,
                phone: tertiary.mobile_number,
                relation: tertiary.relationship || "Emergency 3",
              }
            : { name: "Not configured", phone: "—", relation: "—" },
          contactsCount: custContacts.length,
          bloodGroup: cust.blood_group || "—",
          verified: Boolean(primary),
        };
      });

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.vehicleNo.toLowerCase().includes(q) ||
          r.ownerName.toLowerCase().includes(q) ||
          r.primaryContact.name.toLowerCase().includes(q) ||
          r.tagId.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("getAdminEmergencyContacts error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch emergency contacts",
      error: error.message,
    });
  }
};
