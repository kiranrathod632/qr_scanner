import User from "../../models/User.js";
import Role from "../../models/Role.js";
import Customer from "../../models/Customer.js";
import Vehicle from "../../models/Vehicle.js";
import QRTag from "../../models/QRTag.js";
import QRAllocation from "../../models/QRAllocation.js";
import SellerOrder from "../../models/SellerOrder.js";
import Subscription from "../../models/Subscription.js";
import EmergencyContact from "../../models/EmergencyContact.js";
import ScanLog from "../../models/ScanLog.js";
import { resolveRoleKey } from "../../middlewares/authMiddleware.js";
import {
  ACTIVE_TAG_STATUSES,
  AVAILABLE_TAG_STATUSES,
  BLOCKED_TAG_STATUSES,
  SELLER_TAG_STATUSES,
  buildTagRangeQuery,
  canActivateQrRole,
  createUserSafely,
  findUserByMobile,
  formatDateTime,
  formatDateYMD,
  getScopedAssetIds,
  getScopedUserIds,
  parseTagCode,
  resolveTagActive,
  resolveTagPayment,
} from "../../lib/roleScope.js";

const findRoleByKey = async (key, defaultName) => {
  return await Role.findOne({
    $or: [{ key }, { name: new RegExp(`^${defaultName}$`, "i") }],
  });
};

export const extractScannedTagIdentifier = (raw = "") => {
  const input = String(raw || "").trim();
  if (!input) return { tagCode: "", qrToken: "" };

  const scanMatch = input.match(/\/scan\/([^/?#]+)/i);
  const extracted = scanMatch ? decodeURIComponent(scanMatch[1]).trim() : input;

  if (/^[a-f0-9]{16,}$/i.test(extracted)) {
    return { tagCode: "", qrToken: extracted };
  }
  return { tagCode: extracted.toUpperCase(), qrToken: extracted };
};

/**
 * GET /api/admin/users
 * Unified directory of Seller Admins, Sellers, and Staff (excludes Customers)
 */
export const getAllUsers = async (req, res) => {
  try {
    const { role = "all", search = "" } = req.query;
    const scopedUserIds = await getScopedUserIds(req);

    const userFilter = scopedUserIds === null ? {} : { _id: { $in: scopedUserIds } };
    const users = await User.find(userFilter)
      .select("-password")
      .populate("role_id", "name key")
      .sort({ createdAt: -1 });

    const unified = [];

    for (const u of users) {
      const roleKey = resolveRoleKey(u.role_id);
      if (roleKey === "customer") continue;

      const roleLabelMap = {
        super_admin: "Super Admin",
        ops_manager: "Operations Manager",
        support_lead: "Support Lead",
        finance: "Accounts & Finance",
        seller_admin: "Seller Admin",
        seller: "Seller / Shop",
      };

      unified.push({
        _id: u._id,
        entityType: "user",
        id: `USR-${String(u._id).slice(-5).toUpperCase()}`,
        name: u.full_name,
        email: u.email || "—",
        phone: u.mobile_number || "—",
        role: roleKey,
        roleLabel: roleLabelMap[roleKey] || u.role_id?.name || "Staff",
        isSuperAdmin: roleKey === "super_admin",
        org: u.organizationName || "RideTag Console",
        city: u.city || u.territory || "India",
        status: u.is_active ? "Active" : "Blocked",
        joinedDate: formatDateYMD(u.createdAt),
      });
    }

    const filtered = unified.filter((item) => {
      const matchesRole = role === "all" || item.role === role;
      if (!matchesRole) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.org.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q)
      );
    });

    return res.status(200).json({
      success: true,
      data: filtered,
    });
  } catch (error) {
    console.error("getAllUsers error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load user directory",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/users/:id/status
 */
export const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { entityType } = req.body;

    let doc = null;
    if (entityType !== "customer") {
      doc = await User.findById(id).populate("role_id", "name key");
    }
    if (!doc) {
      doc = await Customer.findById(id);
    }
    if (!doc) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (doc.role_id && resolveRoleKey(doc.role_id) === "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Super Admin account cannot be deactivated or blocked",
      });
    }

    if (String(doc._id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot block your own active session account",
      });
    }

    doc.is_active = !doc.is_active;
    await doc.save();

    return res.status(200).json({
      success: true,
      message: `Account ${doc.is_active ? "activated" : "blocked"}`,
      data: {
        _id: doc._id,
        status: doc.is_active ? "Active" : "Blocked",
        is_active: doc.is_active,
      },
    });
  } catch (error) {
    console.error("toggleUserStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to toggle user status",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/seller-admins
 */
export const getSellerAdmins = async (req, res) => {
  try {
    const role = await findRoleByKey("seller_admin", "Seller Admin");
    if (!role && req.roleKey !== "seller_admin") {
      return res.status(200).json({ success: true, data: [] });
    }
    const query =
      req.roleKey === "seller_admin"
        ? { _id: req.user._id }
        : { role_id: role._id };

    const admins = await User.find(query).select("-password").sort({ createdAt: -1 });

    const rows = await Promise.all(
      admins.map(async (admin) => {
        const sellers = await User.find({ parentUserId: admin._id }).select("_id");
        const sellerIds = [admin._id, ...sellers.map((s) => s._id)];
        const [assignedQrs, soldCount, orders] = await Promise.all([
          QRTag.countDocuments({ assignedTo: { $in: sellerIds } }),
          QRTag.countDocuments({
            assignedTo: { $in: sellerIds },
            $or: [{ status: { $in: ACTIVE_TAG_STATUSES } }, { vehicle_id: { $ne: null } }],
          }),
          SellerOrder.find({ seller_id: admin._id }).select("totalAmount paidAmount paymentStatus"),
        ]);

        const totalBilled = orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
        const totalPaid = orders.reduce(
          (s, o) =>
            s +
            Number(
              o.paidAmount !== undefined && o.paidAmount !== null
                ? o.paidAmount
                : o.paymentStatus === "Paid"
                ? o.totalAmount || 0
                : 0
            ),
          0
        );
        const pendingAmount = Math.max(0, totalBilled - totalPaid);
        const paymentStatus =
          totalBilled === 0
            ? "No Orders"
            : pendingAmount === 0
            ? "Paid"
            : totalPaid > 0
            ? "Partial"
            : "Pending";

        return {
          _id: admin._id,
          id: `SA-${String(admin._id).slice(-4).toUpperCase()}`,
          name: admin.full_name,
          distributorName: admin.organizationName || admin.full_name,
          phone: admin.mobile_number || "",
          email: admin.email || "",
          territory: admin.territory || admin.city || "India",
          managedSellers: sellers.length,
          allocatedQuota: Math.max(admin.allocatedQuota || 0, assignedQrs),
          assignedQrs,
          soldCount,
          totalBilled,
          totalPaid,
          pendingAmount,
          paymentStatus,
          status: admin.is_active ? "Active" : "Blocked",
        };
      })
    );

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("getSellerAdmins error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch Seller Admins",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/seller-admins
 */
export const createSellerAdmin = async (req, res) => {
  try {
    const {
      name,
      full_name,
      distributorName,
      organizationName,
      phone,
      mobile_number,
      email,
      territory,
      allocatedQuota,
      password,
    } = req.body;
    const cleanName = String(name || full_name || "").trim();
    const cleanDistributor = String(distributorName || organizationName || "").trim();
    const cleanPhone = String(phone || mobile_number || "").trim();

    if (!cleanName || !cleanDistributor || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: "Manager name, distributor name, and mobile number are required",
      });
    }

    const role = await findRoleByKey("seller_admin", "Seller Admin");
    if (!role) {
      return res.status(400).json({
        success: false,
        message: "Please create the 'Seller Admin' role first in Roles & Permissions.",
      });
    }

    const existingPhone = await findUserByMobile(cleanPhone);
    if (existingPhone) {
      return res.status(409).json({
        success: false,
        message: "Mobile number already in use",
      });
    }

    const cleanEmail = String(email || "").toLowerCase().trim();
    if (cleanEmail) {
      const existing = await User.findOne({ email: cleanEmail });
      if (existing) {
        return res.status(409).json({ success: false, message: "Email already in use" });
      }
    }

    const admin = await createUserSafely({
      full_name: cleanName,
      organizationName: cleanDistributor,
      mobile_number: cleanPhone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      territory: (territory || "").trim(),
      city: (territory || "").trim(),
      allocatedQuota: Number(allocatedQuota || 1000),
      password: password && password.length >= 6 ? password : "Password@123",
      role_id: role._id,
      is_active: true,
    });

    return res.status(201).json({
      success: true,
      message: "Seller Admin created successfully",
      data: {
        _id: admin._id,
        id: `SA-${String(admin._id).slice(-4).toUpperCase()}`,
        name: admin.full_name,
        distributorName: admin.organizationName,
        phone: admin.mobile_number,
        email: admin.email || "",
        territory: admin.territory,
        managedSellers: 0,
        allocatedQuota: admin.allocatedQuota,
        soldCount: 0,
        status: "Active",
      },
    });
  } catch (error) {
    console.error("createSellerAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create Seller Admin",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/seller-admins/:id
 */
export const updateSellerAdmin = async (req, res) => {
  try {
    const admin = await User.findById(req.params.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Seller Admin not found" });
    }

    const { name, distributorName, phone, mobile_number, email, territory, allocatedQuota, is_active } = req.body;
    const incomingPhone = phone !== undefined ? phone : mobile_number;
    if (incomingPhone !== undefined) {
      const cleanPhone = String(incomingPhone || "").trim();
      if (!cleanPhone) {
        return res.status(400).json({ success: false, message: "Mobile number is required" });
      }
      const existingPhone = await findUserByMobile(cleanPhone, { _id: { $ne: admin._id } });
      if (existingPhone) {
        return res.status(409).json({ success: false, message: "Mobile number already in use" });
      }
      admin.mobile_number = cleanPhone;
    }

    if (name !== undefined) admin.full_name = name.trim();
    if (distributorName !== undefined) admin.organizationName = distributorName.trim();
    if (email !== undefined) {
      const cleanEmail = String(email || "").toLowerCase().trim();
      if (cleanEmail) {
        const existingEmail = await User.findOne({ email: cleanEmail, _id: { $ne: admin._id } });
        if (existingEmail) {
          return res.status(409).json({ success: false, message: "Email already in use" });
        }
        admin.email = cleanEmail;
      } else {
        admin.email = undefined;
      }
    }
    if (territory !== undefined) {
      admin.territory = territory.trim();
      admin.city = territory.trim();
    }
    if (allocatedQuota !== undefined) admin.allocatedQuota = Number(allocatedQuota);
    if (is_active !== undefined) admin.is_active = Boolean(is_active);

    await admin.save();

    return res.status(200).json({
      success: true,
      message: "Seller Admin updated successfully",
      data: admin,
    });
  } catch (error) {
    console.error("updateSellerAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update Seller Admin",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/admin/seller-admins/:id
 */
export const deleteSellerAdmin = async (req, res) => {
  try {
    const admin = await User.findByIdAndDelete(req.params.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Seller Admin not found" });
    }
    await User.updateMany({ parentUserId: admin._id }, { $set: { parentUserId: null } });
    return res.status(200).json({ success: true, message: "Seller Admin removed" });
  } catch (error) {
    console.error("deleteSellerAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete Seller Admin",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/seller-admins/:id/details
 * Full dossier for a Seller Admin: QR allocations, purchase orders, payment ledger, managed sellers
 */
export const getSellerAdminDetails = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.roleKey === "seller_admin" && String(req.user._id) !== String(id)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const admin = await User.findById(id).select("-password");
    if (!admin) {
      return res.status(404).json({ success: false, message: "Seller Admin not found" });
    }

    const sellers = await User.find({ parentUserId: admin._id })
      .select("full_name organizationName mobile_number city is_active")
      .sort({ createdAt: -1 });

    const allPartnerIds = [admin._id, ...sellers.map((s) => s._id)];

    const [
      totalQrsAllocated,
      totalQrsActivated,
      orders,
      allocations,
      availableTagsList,
    ] = await Promise.all([
      QRTag.countDocuments({ assignedTo: { $in: allPartnerIds } }),
      QRTag.countDocuments({
        assignedTo: { $in: allPartnerIds },
        $or: [{ status: { $in: ACTIVE_TAG_STATUSES } }, { vehicle_id: { $ne: null } }],
      }),
      SellerOrder.find({ seller_id: admin._id }).sort({ orderDate: -1, createdAt: -1 }),
      QRAllocation.find({ assigneeId: admin._id }).sort({ createdAt: -1 }),
      QRTag.find({ status: { $in: AVAILABLE_TAG_STATUSES } })
        .select("tagCode prefix serialNumber")
        .sort({ serialNumber: 1, tagCode: 1 }),
    ]);

    const availableWarehouseCount = availableTagsList.length;
    const prefixSet = new Set();
    let nextAvailablePrefix = "RT";
    let nextAvailableSerial = 10001;
    if (availableTagsList.length > 0) {
      const sortedAvail = availableTagsList
        .map((t) => {
          const parsed = parseTagCode(t.tagCode);
          const p = (t.prefix || parsed.prefix || "RT").toUpperCase();
          const s = t.serialNumber || parsed.serialNumber || 0;
          prefixSet.add(p);
          return { prefix: p, serial: s };
        })
        .sort((a, b) => a.serial - b.serial);
      nextAvailablePrefix = sortedAvail[0].prefix;
      nextAvailableSerial = sortedAvail[0].serial || 10001;
    }

    const sellerStats = await Promise.all(
      sellers.map(async (s) => {
        const assigned = await QRTag.countDocuments({ assignedTo: s._id });
        const sold = await QRTag.countDocuments({
          assignedTo: s._id,
          $or: [{ status: { $in: ACTIVE_TAG_STATUSES } }, { vehicle_id: { $ne: null } }],
        });
        return {
          _id: s._id,
          shopName: s.organizationName || s.full_name,
          ownerName: s.full_name,
          phone: s.mobile_number || "—",
          city: s.city || "India",
          assignedQrs: assigned,
          soldQrs: sold,
          status: s.is_active ? "Active" : "Blocked",
        };
      })
    );

    const formattedOrders = orders.map((o) => {
      const totalAmt = Number(o.totalAmount || 0);
      const paidAmt = Number(
        o.paidAmount !== undefined && o.paidAmount !== null
          ? o.paidAmount
          : o.paymentStatus === "Paid"
          ? totalAmt
          : 0
      );
      const pendingAmt = Math.max(0, totalAmt - paidAmt);
      return {
        _id: o._id,
        id: o.orderCode,
        packType: o.packType,
        tagRange: o.tagRange || "—",
        quantity: o.quantity,
        totalAmount: totalAmt,
        paidAmount: paidAmt,
        pendingAmount: pendingAmt,
        paymentMode: o.paymentMode,
        paymentStatus: o.paymentStatus,
        dispatchStatus: o.dispatchStatus,
        orderDate: formatDateYMD(o.orderDate || o.createdAt),
        paymentHistory: (o.paymentHistory || []).map((ph) => ({
          amount: ph.amount,
          paymentMode: ph.paymentMode,
          referenceId: ph.referenceId,
          note: ph.note,
          paidAt: formatDateYMD(ph.paidAt),
        })),
      };
    });

    const totalBilled = formattedOrders.reduce((s, o) => s + o.totalAmount, 0);
    const totalPaid = formattedOrders.reduce((s, o) => s + o.paidAmount, 0);
    const pendingAmount = Math.max(0, totalBilled - totalPaid);
    const overallPaymentStatus =
      totalBilled === 0
        ? "No Orders"
        : pendingAmount === 0
        ? "Paid"
        : totalPaid > 0
        ? "Partial"
        : "Pending";

    return res.status(200).json({
      success: true,
      data: {
        admin: {
          _id: admin._id,
          id: `SA-${String(admin._id).slice(-4).toUpperCase()}`,
          name: admin.full_name,
          distributorName: admin.organizationName || admin.full_name,
          phone: admin.mobile_number || "—",
          email: admin.email || "",
          territory: admin.territory || admin.city || "India",
          allocatedQuota: Math.max(admin.allocatedQuota || 0, totalQrsAllocated),
          status: admin.is_active ? "Active" : "Blocked",
          joinedDate: formatDateYMD(admin.createdAt),
        },
        summary: {
          totalQrsAllocated,
          totalQrsActivated,
          inHandQrs: Math.max(0, totalQrsAllocated - totalQrsActivated),
          managedSellersCount: sellers.length,
          totalBilled,
          totalPaid,
          pendingAmount,
          overallPaymentStatus,
        },
        nextAvailablePrefix,
        nextAvailableSerial,
        availablePrefixes: Array.from(prefixSet),
        availableWarehouseCount,
        orders: formattedOrders,
        allocations: allocations.map((a) => ({
          _id: a._id,
          id: a.allocationCode,
          tagRange: a.tagRange,
          quantity: a.quantity,
          totalAmount: a.totalAmount || 0,
          paidAmount: a.paidAmount || 0,
          paymentStatus: a.paymentStatus || "Paid",
          status: a.status,
          assignedDate: formatDateYMD(a.createdAt),
        })),
        sellers: sellerStats,
      },
    });
  } catch (error) {
    console.error("getSellerAdminDetails error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load Seller Admin details",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/seller-admins/:id/sell-qr
 * Sells & allocates a batch of warehouse QR tags to a Seller Admin and creates a tracked payment order
 */
export const sellQrToSellerAdmin = async (req, res) => {
  try {
    if (["seller_admin", "seller", "customer"].includes(req.roleKey)) {
      return res.status(403).json({
        success: false,
        message: "Only HQ admins can sell warehouse QR stock to a Seller Admin",
      });
    }

    const admin = await User.findById(req.params.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Seller Admin not found" });
    }

    const {
      prefix,
      startSerial,
      quantity,
      totalAmount,
      paidAmount = 0,
      paymentMode = "Razorpay UPI",
      dispatchStatus = "Dispatched",
      referenceId = "",
      note = "",
    } = req.body;

    const start = Number(startSerial);
    const qty = Number(quantity);

    if (!Number.isInteger(start) || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({
        success: false,
        message: "Valid startSerial and quantity are required",
      });
    }

    const baseStatusFilter = { status: { $in: AVAILABLE_TAG_STATUSES } };
    let resolvedPrefix = String(prefix || "").trim().toUpperCase();
    if (!resolvedPrefix) {
      const sample = await QRTag.findOne(baseStatusFilter).select("prefix tagCode");
      resolvedPrefix = sample?.prefix || parseTagCode(sample?.tagCode).prefix || "RT";
    }

    const end = start + qty - 1;
    const tagMatchQuery = buildTagRangeQuery({
      prefix: resolvedPrefix,
      start,
      end,
      statusFilter: baseStatusFilter,
    });

    const matchingTags = await QRTag.find(tagMatchQuery)
      .sort({ serialNumber: 1, tagCode: 1 })
      .select("_id tagCode serialNumber");

    if (matchingTags.length < qty) {
      const [availCount, firstAvail] = await Promise.all([
        QRTag.countDocuments(baseStatusFilter),
        QRTag.findOne(baseStatusFilter).sort({ serialNumber: 1, tagCode: 1 }).select("tagCode"),
      ]);
      const hint =
        availCount === 0
          ? "Warehouse stock is empty. Please generate a QR batch first in QR Generate."
          : `Available warehouse stock includes ${firstAvail?.tagCode} (${availCount} tags available).`;
      return res.status(400).json({
        success: false,
        message: `Only ${matchingTags.length} available warehouse tags found in range ${resolvedPrefix}-${start} to ${resolvedPrefix}-${end} (requested ${qty}). ${hint}`,
      });
    }

    const totalAmt = Math.max(0, Number(totalAmount ?? qty * 99));
    const paidAmt = Math.min(totalAmt, Math.max(0, Number(paidAmount || 0)));
    const paymentStatus =
      totalAmt === 0 || paidAmt >= totalAmt
        ? "Paid"
        : paidAmt > 0
        ? "Partial"
        : "Pending";

    const partnerName = admin.organizationName || admin.full_name;
    const tagRange = `${resolvedPrefix}-${start} - ${resolvedPrefix}-${end}`;
    const paidTagCount =
      totalAmt === 0 || paidAmt >= totalAmt
        ? matchingTags.length
        : paidAmt > 0
        ? Math.floor((paidAmt / totalAmt) * matchingTags.length)
        : 0;

    const paidIds = matchingTags.slice(0, paidTagCount).map((t) => t._id);
    const unpaidIds = matchingTags.slice(paidTagCount).map((t) => t._id);

    if (paidIds.length > 0) {
      await QRTag.updateMany(
        { _id: { $in: paidIds } },
        {
          $set: {
            assignedTo: admin._id,
            assignedToName: partnerName,
            assignedBy: req.user._id,
            assignedAt: new Date(),
            status: "with_seller",
            isPaid: true,
            paymentStatus: "PAID",
            paymentMode,
            soldAt: new Date(),
            paymentVerifiedBy: req.user._id,
            "purchaseInfo.isPaid": true,
            "purchaseInfo.paymentStatus": "PAID",
          },
        }
      );
    }

    if (unpaidIds.length > 0) {
      await QRTag.updateMany(
        { _id: { $in: unpaidIds } },
        {
          $set: {
            assignedTo: admin._id,
            assignedToName: partnerName,
            assignedBy: req.user._id,
            assignedAt: new Date(),
            status: "with_seller",
            isPaid: false,
            paymentStatus: "UNPAID",
            "purchaseInfo.isPaid": false,
            "purchaseInfo.paymentStatus": "UNPAID",
          },
        }
      );
    }

    const [allocCount, orderCount] = await Promise.all([
      QRAllocation.countDocuments(),
      SellerOrder.countDocuments(),
    ]);
    const year = new Date().getFullYear();

    const order = await SellerOrder.create({
      orderCode: `ORD-${year}-${900 + orderCount + 1}`,
      seller_id: admin._id,
      sellerName: partnerName,
      city: admin.territory || admin.city || "India",
      packType: `Distributor QR Pack (${qty} QRs)`,
      tagRange,
      quantity: qty,
      totalAmount: totalAmt,
      paidAmount: paidAmt,
      paymentMode,
      paymentStatus,
      dispatchStatus,
      requesterRole: req.roleKey,
      approvalStatus: "Approved",
      approvedBy: req.user._id,
      approvedAt: new Date(),
      orderDate: new Date(),
      paymentHistory:
        paidAmt > 0
          ? [
              {
                amount: paidAmt,
                paymentMode,
                referenceId,
                note: note || "Initial payment on QR sale",
                paidAt: new Date(),
                recordedBy: req.user._id,
              },
            ]
          : [],
    });

    const allocation = await QRAllocation.create({
      allocationCode: `ALC-${year}-${String(allocCount + 1).padStart(2, "0")}`,
      assigneeType: "seller_admin",
      assigneeId: admin._id,
      assigneeName: partnerName,
      managerName: admin.full_name,
      phone: admin.mobile_number || "",
      city: admin.territory || admin.city || "India",
      startSerial: start,
      endSerial: end,
      tagRange,
      quantity: qty,
      status: dispatchStatus,
      order_id: order._id,
      totalAmount: totalAmt,
      paidAmount: paidAmt,
      paymentStatus,
      allocatedBy: req.user._id,
    });

    order.allocation_id = allocation._id;
    await order.save();

    const totalAssignedNow = await QRTag.countDocuments({ assignedTo: admin._id });
    if (totalAssignedNow > (admin.allocatedQuota || 0)) {
      admin.allocatedQuota = totalAssignedNow;
      await admin.save();
    }

    return res.status(201).json({
      success: true,
      message: `Sold & allocated ${qty} QRs (${tagRange}) to ${partnerName}`,
      data: { order, allocation },
    });
  } catch (error) {
    console.error("sellQrToSellerAdmin error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to sell QR batch to Seller Admin",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/seller-admins/:id/orders/:orderId/payment
 * Records a payment (partial or full) against a Seller Admin's QR order
 */
export const recordSellerAdminPayment = async (req, res) => {
  try {
    if (["seller_admin", "seller", "customer"].includes(req.roleKey)) {
      return res.status(403).json({
        success: false,
        message: "Only HQ admins can record payments",
      });
    }

    const { id, orderId } = req.params;
    const { amount, paymentMode = "Razorpay UPI", referenceId = "", note = "" } = req.body;
    const payAmount = Number(amount);

    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Positive payment amount is required",
      });
    }

    const order = await SellerOrder.findOne({ _id: orderId, seller_id: id });
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found for this Seller Admin" });
    }

    const currentPaid = Number(
      order.paidAmount !== undefined && order.paidAmount !== null
        ? order.paidAmount
        : order.paymentStatus === "Paid"
        ? order.totalAmount
        : 0
    );
    const remaining = Math.max(0, Number(order.totalAmount) - currentPaid);
    if (remaining === 0) {
      return res.status(400).json({ success: false, message: "This order is already fully paid" });
    }

    const appliedAmount = Math.min(remaining, payAmount);
    order.paidAmount = currentPaid + appliedAmount;
    order.paymentStatus = order.paidAmount >= order.totalAmount ? "Paid" : "Partial";
    order.paymentMode = paymentMode;
    order.paymentHistory = [
      ...(order.paymentHistory || []),
      {
        amount: appliedAmount,
        paymentMode,
        referenceId,
        note: note || "Payment recorded",
        paidAt: new Date(),
        recordedBy: req.user._id,
      },
    ];
    await order.save();

    if (order.allocation_id) {
      const alloc = await QRAllocation.findByIdAndUpdate(
        order.allocation_id,
        {
          $set: {
            paidAmount: order.paidAmount,
            paymentStatus: order.paymentStatus,
          },
        },
        { new: true }
      );

      // Proportionally mark matching allocation tags as PAID based on updated paidAmount
      if (alloc && order.totalAmount > 0) {
        const prefix = (alloc.tagRange || "").split("-")[0]?.trim().toUpperCase() || "RT";
        const allocTags = await QRTag.find(
          buildTagRangeQuery({
            prefix,
            start: alloc.startSerial,
            end: alloc.endSerial,
            statusFilter: {},
          })
        ).sort({ serialNumber: 1, tagCode: 1 });

        const targetPaidCount =
          order.paidAmount >= order.totalAmount
            ? allocTags.length
            : Math.floor((order.paidAmount / order.totalAmount) * allocTags.length);

        const unpaidTagsToMark = allocTags
          .filter((t) => !resolveTagPayment(t).isPaid)
          .slice(
            0,
            Math.max(
              0,
              targetPaidCount - allocTags.filter((t) => resolveTagPayment(t).isPaid).length
            )
          );

        if (unpaidTagsToMark.length > 0) {
          await QRTag.updateMany(
            { _id: { $in: unpaidTagsToMark.map((t) => t._id) } },
            {
              $set: {
                isPaid: true,
                paymentStatus: "PAID",
                paymentMode,
                soldAt: new Date(),
                paymentVerifiedBy: req.user._id,
                "purchaseInfo.isPaid": true,
                "purchaseInfo.paymentStatus": "PAID",
              },
            }
          );
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: `Recorded ₹${appliedAmount.toLocaleString("en-IN")} payment (${order.paymentStatus})`,
      data: order,
    });
  } catch (error) {
    console.error("recordSellerAdminPayment error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to record payment",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/sellers
 */
export const getSellers = async (req, res) => {
  try {
    const sellerRole = await findRoleByKey("seller", "Seller");
    const distributorRole = await findRoleByKey("seller_admin", "Seller Admin");

    if (!sellerRole && req.roleKey !== "seller") {
      return res.status(200).json({
        success: true,
        data: { sellers: [], distributors: [] },
      });
    }

    let query = sellerRole ? { role_id: sellerRole._id } : { _id: req.user._id };
    if (req.roleKey === "seller_admin") {
      query = { ...query, parentUserId: req.user._id };
    } else if (req.roleKey === "seller") {
      query = { _id: req.user._id };
    }

    const [sellers, distributors] = await Promise.all([
      User.find(query)
        .select("-password")
        .populate("parentUserId", "full_name organizationName")
        .sort({ createdAt: -1 }),
      distributorRole
        ? User.find(
            req.roleKey === "seller_admin"
              ? { _id: req.user._id }
              : { role_id: distributorRole._id, is_active: true }
          ).select("full_name organizationName")
        : Promise.resolve([]),
    ]);

    const rows = await Promise.all(
      sellers.map(async (sel) => {
        const sellerTags = await QRTag.find({ assignedTo: sel._id }).select(
          "status vehicle_id isPaid paymentStatus purchaseInfo"
        );
        const assignedQrs = sellerTags.length;
        const paidQrs = sellerTags.filter((t) => resolveTagPayment(t).isPaid).length;
        const soldQrs = sellerTags.filter(
          (t) => ACTIVE_TAG_STATUSES.includes(t.status) || Boolean(t.vehicle_id)
        ).length;
        const earned = soldQrs * 30;
        return {
          _id: sel._id,
          id: `SEL-${String(sel._id).slice(-4).toUpperCase()}`,
          shopName: sel.organizationName || sel.full_name,
          ownerName: sel.full_name,
          phone: sel.mobile_number || "",
          email: sel.email || "",
          city: sel.city || "India",
          parentUserId: sel.parentUserId?._id || "",
          distributor:
            sel.parentUserId?.organizationName || sel.parentUserId?.full_name || "Direct / HQ",
          assignedQrs,
          paidQrs,
          unpaidQrs: Math.max(0, assignedQrs - paidQrs),
          soldQrs,
          walletBalance: `₹${earned.toLocaleString("en-IN")}`,
          status: sel.is_active ? "Active" : "Blocked",
        };
      })
    );

    return res.status(200).json({
      success: true,
      data: {
        sellers: rows,
        distributors: distributors.map((d) => ({
          _id: d._id,
          name: d.organizationName || d.full_name,
        })),
      },
    });
  } catch (error) {
    console.error("getSellers error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch sellers",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/sellers
 */
export const createSeller = async (req, res) => {
  try {
    const {
      shopName,
      organizationName,
      ownerName,
      full_name,
      phone,
      mobile_number,
      email,
      city,
      parentUserId,
      password,
    } = req.body;
    const cleanShop = String(shopName || organizationName || "").trim();
    const cleanOwner = String(ownerName || full_name || "").trim();
    const cleanPhone = String(phone || mobile_number || "").trim();

    if (!cleanShop || !cleanOwner || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: "Shop name, owner name, and phone number are required",
      });
    }

    const sellerRole = await findRoleByKey("seller", "Seller");
    if (!sellerRole) {
      return res.status(400).json({
        success: false,
        message: "Please create the 'Seller' role first in Roles & Permissions.",
      });
    }

    const existingPhone = await findUserByMobile(cleanPhone);
    if (existingPhone) {
      return res.status(409).json({ success: false, message: "Mobile number already exists" });
    }

    const cleanEmail = String(email || "").toLowerCase().trim();
    if (cleanEmail) {
      const exists = await User.findOne({ email: cleanEmail });
      if (exists) {
        return res.status(409).json({ success: false, message: "Email already exists" });
      }
    }

    const resolvedParent =
      req.roleKey === "seller_admin" ? req.user._id : parentUserId || null;

    const seller = await createUserSafely({
      full_name: cleanOwner,
      organizationName: cleanShop,
      mobile_number: cleanPhone,
      ...(cleanEmail ? { email: cleanEmail } : {}),
      city: (city || "").trim(),
      parentUserId: resolvedParent,
      password: password && password.length >= 6 ? password : "Password@123",
      role_id: sellerRole._id,
      is_active: true,
    });

    return res.status(201).json({
      success: true,
      message: "Seller registered successfully",
      data: seller,
    });
  } catch (error) {
    console.error("createSeller error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to register seller",
      error: error.message,
    });
  }
};

/**
 * PUT /api/admin/sellers/:id
 */
export const updateSeller = async (req, res) => {
  try {
    const seller = await User.findById(req.params.id);
    if (!seller) {
      return res.status(404).json({ success: false, message: "Seller not found" });
    }

    if (
      req.roleKey === "seller_admin" &&
      String(seller.parentUserId) !== String(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: you can only edit sellers under your distributorship",
      });
    }

    const { shopName, ownerName, phone, mobile_number, email, city, parentUserId, is_active } = req.body;
    const incomingPhone = phone !== undefined ? phone : mobile_number;
    if (incomingPhone !== undefined) {
      const cleanPhone = String(incomingPhone || "").trim();
      if (!cleanPhone) {
        return res.status(400).json({ success: false, message: "Mobile number is required" });
      }
      const existingPhone = await findUserByMobile(cleanPhone, { _id: { $ne: seller._id } });
      if (existingPhone) {
        return res.status(409).json({ success: false, message: "Mobile number already exists" });
      }
      seller.mobile_number = cleanPhone;
    }

    if (shopName !== undefined) seller.organizationName = shopName.trim();
    if (ownerName !== undefined) seller.full_name = ownerName.trim();
    if (email !== undefined) {
      const cleanEmail = String(email || "").toLowerCase().trim();
      if (cleanEmail) {
        const existingEmail = await User.findOne({ email: cleanEmail, _id: { $ne: seller._id } });
        if (existingEmail) {
          return res.status(409).json({ success: false, message: "Email already exists" });
        }
        seller.email = cleanEmail;
      } else {
        seller.email = undefined;
      }
    }
    if (city !== undefined) seller.city = city.trim();
    if (parentUserId !== undefined && req.roleKey !== "seller_admin") {
      seller.parentUserId = parentUserId || null;
    }
    if (is_active !== undefined) seller.is_active = Boolean(is_active);

    await seller.save();
    return res.status(200).json({
      success: true,
      message: "Seller updated successfully",
      data: seller,
    });
  } catch (error) {
    console.error("updateSeller error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update seller",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/admin/sellers/:id
 */
export const deleteSeller = async (req, res) => {
  try {
    const seller = await User.findById(req.params.id);
    if (!seller) {
      return res.status(404).json({ success: false, message: "Seller not found" });
    }
    if (
      req.roleKey === "seller_admin" &&
      String(seller.parentUserId) !== String(req.user._id)
    ) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    await User.deleteOne({ _id: seller._id });
    return res.status(200).json({ success: true, message: "Seller deleted successfully" });
  } catch (error) {
    console.error("deleteSeller error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete seller",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/sellers/:id/details
 * Seller QR stock dossier: assigned QRs, paid vs unpaid count, activated count, per-tag list
 */
export const getSellerDetails = async (req, res) => {
  try {
    const seller = await User.findById(req.params.id)
      .select("-password")
      .populate("parentUserId", "full_name organizationName");
    if (!seller) {
      return res.status(404).json({ success: false, message: "Seller not found" });
    }

    if (
      req.roleKey === "seller_admin" &&
      String(seller.parentUserId?._id || seller.parentUserId) !== String(req.user._id)
    ) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    if (req.roleKey === "seller" && String(seller._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const tags = await QRTag.find({ assignedTo: seller._id })
      .populate("vehicle_id", "vehicle_number vehicle_model")
      .populate("customer_id", "full_name name mobile_number")
      .sort({ serialNumber: 1, tagCode: 1 });

    let paidCount = 0;
    let unpaidCount = 0;
    let activatedCount = 0;
    let paidReadyToActivateCount = 0;

    const formattedTags = tags.map((t) => {
      const payment = resolveTagPayment(t);
      const isBlocked = BLOCKED_TAG_STATUSES.includes(t.status);
      const isActivated = resolveTagActive(t);

      if (payment.isPaid) paidCount += 1;
      else unpaidCount += 1;

      if (isActivated) activatedCount += 1;
      else if (payment.isPaid && !isBlocked) paidReadyToActivateCount += 1;

      const vehicleNo = t.vehicle_id?.vehicle_number || t.vehicleDetails?.vehicleNumber || "";

      return {
        _id: t._id,
        tagId: t.tagCode,
        serialNumber: t.serialNumber || parseTagCode(t.tagCode).serialNumber,
        status: isActivated ? "Activated" : isBlocked ? "Blocked" : "With Seller",
        activeStatus: isActivated ? "Active" : "Deactive",
        rawStatus: t.status,
        isActivated,
        isBlocked,
        isPaid: payment.isPaid,
        paymentStatus: payment.paymentStatus,
        paidAmount: Number(t.paidAmount || t.purchaseInfo?.amountPaid || 0),
        paymentMode: t.paymentMode || "",
        linkedVehicle: vehicleNo || "Unassigned",
        soldAt: formatDateYMD(t.soldAt),
        activatedAt: formatDateYMD(t.activatedAt),
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        seller: {
          _id: seller._id,
          id: `SEL-${String(seller._id).slice(-4).toUpperCase()}`,
          shopName: seller.organizationName || seller.full_name,
          ownerName: seller.full_name,
          phone: seller.mobile_number || "—",
          email: seller.email || "",
          city: seller.city || "India",
          distributor:
            seller.parentUserId?.organizationName || seller.parentUserId?.full_name || "Direct / HQ",
        },
        summary: {
          totalAssigned: tags.length,
          paidCount,
          unpaidCount,
          activatedCount,
          deactiveCount: tags.length - activatedCount,
          paidReadyToActivateCount,
        },
        tags: formattedTags,
      },
    });
  } catch (error) {
    console.error("getSellerDetails error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load seller details",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/sellers/:id/mark-paid
 * Marks N (e.g., 4 out of 10) or specific unpaid QR tags assigned to this Seller as PAID
 */
export const markSellerTagsPaid = async (req, res) => {
  try {
    const seller = await User.findById(req.params.id);
    if (!seller) {
      return res.status(404).json({ success: false, message: "Seller not found" });
    }

    if (
      req.roleKey === "seller_admin" &&
      String(seller.parentUserId) !== String(req.user._id)
    ) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }
    if (req.roleKey === "seller" && String(seller._id) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    const { count, tagIds, paidAmountPerTag = 99, paymentMode = "UPI / Cash" } = req.body;

    const assignedTags = await QRTag.find({ assignedTo: seller._id }).sort({
      serialNumber: 1,
      tagCode: 1,
    });

    const unpaidTags = assignedTags.filter(
      (t) => !resolveTagPayment(t).isPaid && !BLOCKED_TAG_STATUSES.includes(t.status)
    );

    let targets = [];
    if (Array.isArray(tagIds) && tagIds.length > 0) {
      const idSet = new Set(tagIds.map(String));
      targets = unpaidTags.filter((t) => idSet.has(String(t._id)));
    } else {
      const qty = Number(count || 1);
      if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({ success: false, message: "Valid count or tagIds required" });
      }
      if (unpaidTags.length < qty) {
        return res.status(400).json({
          success: false,
          message: `Only ${unpaidTags.length} unpaid QR tag(s) remaining for this seller.`,
        });
      }
      targets = unpaidTags.slice(0, qty);
    }

    if (targets.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No unpaid QR tags found to mark as PAID.",
      });
    }

    await QRTag.updateMany(
      { _id: { $in: targets.map((t) => t._id) } },
      {
        $set: {
          isPaid: true,
          paymentStatus: "PAID",
          paidAmount: Number(paidAmountPerTag || 0),
          paymentMode,
          soldAt: new Date(),
          soldBy: req.user._id,
          paymentVerifiedBy: req.user._id,
          "purchaseInfo.isPaid": true,
          "purchaseInfo.paymentStatus": "PAID",
          "purchaseInfo.amountPaid": Number(paidAmountPerTag || 0),
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: `Marked ${targets.length} QR tag(s) as PAID (${targets.map((t) => t.tagCode).join(", ")})`,
      data: {
        updatedCount: targets.length,
        tagCodes: targets.map((t) => t.tagCode),
      },
    });
  } catch (error) {
    console.error("markSellerTagsPaid error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to mark tags as paid",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/sellers/:id/activate-paid
 * Activates PAID QR tags for a Seller (only Super Admin / Admin / Seller Admin can activate, and ONLY PAID tags!)
 */
export const activateSellerPaidTags = async (req, res) => {
  try {
    if (!canActivateQrRole(req.roleKey)) {
      return res.status(403).json({
        success: false,
        message: "Only Super Admin, Admin, or Seller Admin can activate QR tags.",
      });
    }

    const seller = await User.findById(req.params.id);
    if (!seller) {
      return res.status(404).json({ success: false, message: "Seller not found" });
    }

    if (
      req.roleKey === "seller_admin" &&
      String(seller.parentUserId) !== String(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only activate PAID tags for sellers under your distributorship",
      });
    }

    const { count, tagIds } = req.body;
    const assignedTags = await QRTag.find({ assignedTo: seller._id }).sort({
      serialNumber: 1,
      tagCode: 1,
    });

    const eligiblePaidTags = assignedTags.filter(
      (t) =>
        resolveTagPayment(t).isPaid &&
        !resolveTagActive(t) &&
        !BLOCKED_TAG_STATUSES.includes(t.status)
    );

    let targets = [];
    if (Array.isArray(tagIds) && tagIds.length > 0) {
      const idSet = new Set(tagIds.map(String));
      const selected = assignedTags.filter((t) => idSet.has(String(t._id)));
      const unpaidSelected = selected.filter((t) => !resolveTagPayment(t).isPaid);
      if (unpaidSelected.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Cannot activate unpaid QR tag(s): ${unpaidSelected
            .map((t) => t.tagCode)
            .join(", ")}. Payment status must be PAID first.`,
        });
      }
      targets = selected.filter(
        (t) => !ACTIVE_TAG_STATUSES.includes(t.status) && !BLOCKED_TAG_STATUSES.includes(t.status)
      );
    } else {
      const qty = count !== undefined ? Number(count) : eligiblePaidTags.length;
      if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
          success: false,
          message: "No PAID QR tags ready to activate.",
        });
      }
      if (eligiblePaidTags.length < qty) {
        return res.status(400).json({
          success: false,
          message: `Only ${eligiblePaidTags.length} PAID tag(s) ready to activate (requested ${qty}). Unpaid tags cannot be activated.`,
        });
      }
      targets = eligiblePaidTags.slice(0, qty);
    }

    if (targets.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No PAID QR tags ready to activate. Mark payment as PAID first.",
      });
    }

    await QRTag.updateMany(
      { _id: { $in: targets.map((t) => t._id) } },
      {
        $set: {
          status: "activated",
          activatedAt: new Date(),
          activatedBy: req.user._id,
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: `Activated ${targets.length} PAID QR tag(s): ${targets.map((t) => t.tagCode).join(", ")}`,
      data: {
        activatedCount: targets.length,
        tagCodes: targets.map((t) => t.tagCode),
      },
    });
  } catch (error) {
    console.error("activateSellerPaidTags error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to activate paid QR tags",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/customers/form-options
 * Returns assignable QR tags for registering a new customer (scoped to caller).
 */
export const getCustomerFormOptions = async (req, res) => {
  try {
    const scopedUserIds = await getScopedUserIds(req);
    const baseQuery = {
      customer_id: null,
      vehicle_id: null,
      status: { $nin: BLOCKED_TAG_STATUSES },
    };

    const query =
      scopedUserIds === null
        ? baseQuery
        : {
            ...baseQuery,
            assignedTo: { $in: scopedUserIds },
          };

    const tags = await QRTag.find(query)
      .select("_id tagCode status isPaid paymentStatus purchaseInfo")
      .sort({ serialNumber: 1, tagCode: 1 })
      .limit(250);

    return res.status(200).json({
      success: true,
      data: {
        canActivateTag: canActivateQrRole(req.roleKey),
        tags: tags.map((t) => {
          const pay = resolveTagPayment(t);
          return {
            _id: t._id,
            tagCode: t.tagCode,
            status: t.status,
            isPaid: pay.isPaid,
            paymentStatus: pay.paymentStatus,
          };
        }),
      },
    });
  } catch (error) {
    console.error("getCustomerFormOptions error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load customer registration options",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/customers
 * Allows Seller, Seller Admin, Admin, or Super Admin to register a new customer (with optional vehicle, emergency contact, and QR tag link).
 */
export const createAdminCustomer = async (req, res) => {
  try {
    const {
      full_name,
      name,
      mobile_number,
      phone,
      alternate_mobile_number = "",
      email = "",
      blood_group = "",
      address = "",
      city = "",
      state = "",
      pincode = "",
      password,
      vehicle_number = "",
      vehicle_type = "Car",
      vehicle_model = "",
      emergency_contact_name = "",
      emergency_contact_number = "",
      emergency_contact_relationship = "Friend",
      emergency_contacts,
      tag_id = "",
      tagCode = "",
      markTagPaid = false,
      activateTag = false,
    } = req.body;

    const cleanName = String(full_name || name || "").trim();
    const cleanPhone = String(mobile_number || phone || "").trim();

    if (!cleanName || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: "Customer name and mobile number are required",
      });
    }

    const existingCustomer = await Customer.findOne({ mobile_number: cleanPhone });
    if (existingCustomer) {
      return res.status(409).json({
        success: false,
        message: "Customer with this mobile number is already registered",
      });
    }

    let linkedTag = null;
    if (tag_id || tagCode) {
      if (tag_id) {
        linkedTag = await QRTag.findById(tag_id);
      } else {
        const { tagCode: parsedCode, qrToken } = extractScannedTagIdentifier(tagCode);
        linkedTag = await QRTag.findOne({
          $or: [
            ...(parsedCode ? [{ tagCode: parsedCode }] : []),
            ...(qrToken ? [{ qrToken }] : []),
          ],
        });
      }

      if (!linkedTag) {
        return res.status(404).json({
          success: false,
          message: "Selected QR tag not found",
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
          message: `QR tag ${linkedTag.tagCode} is blocked and cannot be assigned`,
        });
      }

      const scopedUserIds = await getScopedUserIds(req);
      if (
        scopedUserIds !== null &&
        !scopedUserIds.some((id) => String(id) === String(linkedTag.assignedTo))
      ) {
        return res.status(403).json({
          success: false,
          message: `QR tag ${linkedTag.tagCode} is not assigned to your inventory`,
        });
      }
    }

    const allowedRelations = [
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
      (c) => String(c?.mobile_number || c?.phone || "").trim() || String(c?.full_name || c?.name || "").trim()
    );

    if (validContactsInput.length > 3) {
      return res.status(400).json({
        success: false,
        message: "Maximum 3 emergency contacts allowed per customer",
      });
    }

    const customerRole = await findRoleByKey("customer", "Customer");

    let customer = null;
    try {
      customer = await Customer.create({
        full_name: cleanName,
        mobile_number: cleanPhone,
        alternate_mobile_number: String(alternate_mobile_number || "").trim(),
        email: String(email || "").toLowerCase().trim(),
        blood_group: String(blood_group || "").trim(),
        address: String(address || "").trim(),
        city: String(city || "").trim(),
        state: String(state || "").trim(),
        pincode: String(pincode || "").trim(),
        ...(password && String(password).length >= 6 ? { password: String(password) } : {}),
        role_id: customerRole?._id || undefined,
        registeredBy: req.user._id,
        is_active: true,
      });
    } catch (err) {
      if (err?.code === 11000 && err?.keyPattern?.phone) {
        await Customer.collection.dropIndex("phone_1").catch(() => {});
        customer = await Customer.create({
          full_name: cleanName,
          mobile_number: cleanPhone,
          alternate_mobile_number: String(alternate_mobile_number || "").trim(),
          email: String(email || "").toLowerCase().trim(),
          blood_group: String(blood_group || "").trim(),
          address: String(address || "").trim(),
          city: String(city || "").trim(),
          state: String(state || "").trim(),
          pincode: String(pincode || "").trim(),
          ...(password && String(password).length >= 6 ? { password: String(password) } : {}),
          role_id: customerRole?._id || undefined,
          registeredBy: req.user._id,
          is_active: true,
        });
      } else {
        throw err;
      }
    }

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
          relationship: allowedRelations.includes(rel) ? rel : "Friend",
          is_primary: ec.is_primary !== undefined ? Boolean(ec.is_primary) : idx === 0,
          is_active: true,
        };
      });
      await EmergencyContact.insertMany(contactsToCreate);
      emergencyCount = contactsToCreate.length;
    }

    if (linkedTag) {
      const allowPayVerify = canActivateQrRole(req.roleKey);
      const existingPay = resolveTagPayment(linkedTag);
      const willBePaid = existingPay.isPaid || Boolean(markTagPaid);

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
      linkedTag.soldBy = req.user._id;
      linkedTag.soldAt = new Date();
      linkedTag.claimedAt = new Date();

      if (willBePaid && !existingPay.isPaid) {
        linkedTag.isPaid = true;
        linkedTag.paymentStatus = "PAID";
        linkedTag.paymentVerifiedBy = req.user._id;
        linkedTag.purchaseInfo = {
          ...(linkedTag.purchaseInfo || {}),
          isPaid: true,
          paymentStatus: "PAID",
        };
      } else if (!willBePaid) {
        linkedTag.isPaid = false;
        linkedTag.paymentStatus = "UNPAID";
        linkedTag.purchaseInfo = {
          ...(linkedTag.purchaseInfo || {}),
          isPaid: false,
          paymentStatus: "UNPAID",
        };
      }

      if (allowPayVerify && willBePaid && Boolean(activateTag)) {
        linkedTag.status = "activated";
        linkedTag.activatedAt = new Date();
        linkedTag.activatedBy = req.user._id;
      } else if (!ACTIVE_TAG_STATUSES.includes(linkedTag.status)) {
        linkedTag.status = "assigned";
      }

      await linkedTag.save();
    }

    return res.status(201).json({
      success: true,
      message: linkedTag
        ? `Customer ${cleanName} registered with QR ${linkedTag.tagCode}`
        : `Customer ${cleanName} registered successfully`,
      data: {
        _id: customer._id,
        id: `CUST-${String(customer._id).slice(-4).toUpperCase()}`,
        name: customer.full_name,
        phone: customer.mobile_number,
        city: customer.city || "—",
        vehicleNo: createdVehicle?.vehicle_number || "—",
        vehicleModel: createdVehicle?.vehicle_model || "—",
        vehicleType: createdVehicle?.vehicle_type || "Car",
        tagId: linkedTag?.tagCode || "—",
        plan: "Standard Protection",
        expiryDate: "—",
        emergencyCount,
        status: "Active",
      },
    });
  } catch (error) {
    console.error("createAdminCustomer error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to register customer",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/customers
 */
export const getAdminCustomers = async (req, res) => {
  try {
    const { search = "" } = req.query;
    const assetScope = await getScopedAssetIds(req);
    const filter = assetScope === null ? {} : { _id: { $in: assetScope.customerIds } };

    const customers = await Customer.find(filter)
      .populate("vehicles")
      .populate("emergency_contacts")
      .sort({ createdAt: -1 });

    const customerIds = customers.map((c) => c._id);
    const [tags, subs] = await Promise.all([
      QRTag.find({ customer_id: { $in: customerIds } }).select("customer_id tagCode vehicle_id"),
      Subscription.find({ customer_id: { $in: customerIds } }).sort({ expiryDate: -1 }),
    ]);

    const tagByCustomer = new Map();
    for (const t of tags) {
      if (t.customer_id && !tagByCustomer.has(String(t.customer_id))) {
        tagByCustomer.set(String(t.customer_id), t.tagCode);
      }
    }

    const subByCustomer = new Map();
    for (const s of subs) {
      if (s.customer_id && !subByCustomer.has(String(s.customer_id))) {
        subByCustomer.set(String(s.customer_id), s);
      }
    }

    let rows = await Promise.all(
      customers.map(async (c) => {
        const primaryVehicle = c.vehicles?.[0];
        const tagId = tagByCustomer.get(String(c._id)) || "—";
        const sub = subByCustomer.get(String(c._id));
        const emergencyCount =
          c.emergency_contacts?.length ??
          (await EmergencyContact.countDocuments({ customer_id: c._id }));

        return {
          _id: c._id,
          id: `CUST-${String(c._id).slice(-4).toUpperCase()}`,
          name: c.full_name || c.name || "Vehicle Owner",
          phone: c.mobile_number || "—",
          vehicleNo: primaryVehicle?.vehicle_number || "—",
          vehicleModel: primaryVehicle?.vehicle_model || "—",
          vehicleType: primaryVehicle?.vehicle_type || "Car",
          tagId,
          plan: sub?.planName || "Standard Protection",
          expiryDate: sub ? formatDateYMD(sub.expiryDate) : "—",
          emergencyCount,
          is_active: c.is_active !== false,
          status: c.is_active ? "Active" : "Blocked",
        };
      })
    );

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.vehicleNo.toLowerCase().includes(q) ||
          r.tagId.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("getAdminCustomers error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch customers",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/customers/:id/status
 * Block or unblock a Customer (scoped for Seller / Seller Admin)
 */
export const toggleCustomerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const assetScope = await getScopedAssetIds(req);
    if (
      assetScope !== null &&
      !assetScope.customerIds.some((cid) => String(cid) === String(id))
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update customers within your inventory scope",
      });
    }

    const customer = await Customer.findById(id);
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    customer.is_active = !customer.is_active;
    await customer.save();

    return res.status(200).json({
      success: true,
      message: `Customer ${customer.is_active ? "unblocked" : "blocked"} successfully`,
      data: {
        _id: customer._id,
        status: customer.is_active ? "Active" : "Blocked",
        is_active: customer.is_active,
      },
    });
  } catch (error) {
    console.error("toggleCustomerStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update customer status",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/customers/:id/details
 * Full customer dossier for Eye button modal (profile, vehicles, QR tags, emergency contacts, subscriptions, recent scans)
 */
export const getCustomerDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const assetScope = await getScopedAssetIds(req);
    if (
      assetScope !== null &&
      !assetScope.customerIds.some((cid) => String(cid) === String(id))
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: customer is outside your scope",
      });
    }

    const customer = await Customer.findById(id).populate(
      "registeredBy",
      "full_name organizationName"
    );
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    const vehicles = await Vehicle.find({ customer_id: customer._id }).sort({ createdAt: -1 });
    const vehicleIds = vehicles.map((v) => v._id);

    const [contacts, tags, subscriptions] = await Promise.all([
      EmergencyContact.find({ customer_id: customer._id }).sort({ is_primary: -1, createdAt: 1 }),
      QRTag.find({
        $or: [
          { customer_id: customer._id },
          ...(vehicleIds.length > 0 ? [{ vehicle_id: { $in: vehicleIds } }] : []),
        ],
      })
        .populate("assignedTo", "full_name organizationName")
        .sort({ createdAt: -1 }),
      Subscription.find({ customer_id: customer._id }).sort({ expiryDate: -1 }),
    ]);

    const tagIds = tags.map((t) => t._id);
    const scans =
      tagIds.length > 0 || customer._id
        ? await ScanLog.find({
            $or: [
              { customer_id: customer._id },
              ...(tagIds.length > 0 ? [{ tag_id: { $in: tagIds } }] : []),
            ],
          })
            .sort({ scannedAt: -1 })
            .limit(10)
        : [];

    const tagByVehicle = new Map();
    for (const t of tags) {
      if (t.vehicle_id && !tagByVehicle.has(String(t.vehicle_id))) {
        tagByVehicle.set(String(t.vehicle_id), t.tagCode);
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        customer: {
          _id: customer._id,
          id: `CUST-${String(customer._id).slice(-4).toUpperCase()}`,
          name: customer.full_name || customer.name || "Vehicle Owner",
          phone: customer.mobile_number || "—",
          alternatePhone: customer.alternate_mobile_number || "—",
          email: customer.email || "—",
          bloodGroup: customer.blood_group || "—",
          address: customer.address || "—",
          city: customer.city || "—",
          state: customer.state || "—",
          pincode: customer.pincode || "—",
          is_active: customer.is_active !== false,
          status: customer.is_active !== false ? "Active" : "Blocked",
          joinedDate: formatDateYMD(customer.createdAt),
          registeredBy:
            customer.registeredBy?.organizationName ||
            customer.registeredBy?.full_name ||
            "Direct / Self",
        },
        vehicles: vehicles.map((v) => ({
          _id: v._id,
          vehicleNumber: v.vehicle_number || "—",
          vehicleType: v.vehicle_type || "Car",
          vehicleModel: v.vehicle_model || "—",
          tagCode: tagByVehicle.get(String(v._id)) || "—",
          status: v.is_active ? "Active" : "Inactive",
        })),
        qrTags: tags.map((t) => {
          const pay = resolveTagPayment(t);
          const isActivated = resolveTagActive(t);
          return {
            _id: t._id,
            tagCode: t.tagCode,
            paymentStatus: pay.paymentStatus,
            isPaid: pay.isPaid,
            activeStatus: isActivated ? "Active" : "Deactive",
            sellerName:
              t.assignedToName ||
              t.assignedTo?.organizationName ||
              t.assignedTo?.full_name ||
              "Main Warehouse",
            activatedAt: formatDateYMD(t.activatedAt || t.claimedAt || t.createdAt),
            totalScans: Number(t.totalScans || 0),
          };
        }),
        emergencyContacts: contacts.map((ec) => ({
          _id: ec._id,
          name: ec.full_name || ec.name || "Emergency Contact",
          phone: ec.mobile_number || "—",
          alternatePhone: ec.alternate_mobile_number || "",
          relationship: ec.relationship || "Family",
          isPrimary: Boolean(ec.is_primary),
        })),
        subscriptions: subscriptions.map((s) => ({
          _id: s._id,
          subCode: s.subCode,
          planName: s.planName,
          amount: `₹${Number(s.amount || 0).toLocaleString("en-IN")}`,
          startDate: formatDateYMD(s.startDate),
          expiryDate: formatDateYMD(s.expiryDate),
          status: s.status,
        })),
        recentScans: scans.map((sc) => ({
          _id: sc._id,
          scanCode: sc.scanCode,
          tagCode: sc.tagCode,
          reason: sc.reason,
          location: sc.scannerCity || sc.location || "India",
          status: sc.status || sc.outcome,
          scannedAt: formatDateTime(sc.scannedAt),
        })),
      },
    });
  } catch (error) {
    console.error("getCustomerDetails error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load customer details",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/customers/verify-qr
 * Verifies a scanned QR code or URL is valid, unblocked, unlinked, and within caller's inventory scope.
 */
export const verifyCustomerQr = async (req, res) => {
  try {
    const rawCode = req.query.code || req.params.code || "";
    const { tagCode, qrToken } = extractScannedTagIdentifier(rawCode);

    if (!tagCode && !qrToken) {
      return res.status(400).json({
        success: false,
        message: "Please scan or enter a valid QR tag code",
      });
    }

    const tag = await QRTag.findOne({
      $or: [
        ...(tagCode ? [{ tagCode }] : []),
        ...(qrToken ? [{ qrToken }] : []),
      ],
    });

    if (!tag) {
      return res.status(404).json({
        success: false,
        message: `QR tag "${tagCode || qrToken}" not found`,
      });
    }

    if (BLOCKED_TAG_STATUSES.includes(tag.status)) {
      return res.status(400).json({
        success: false,
        message: `QR tag ${tag.tagCode} is blocked and cannot be assigned`,
      });
    }

    if (tag.customer_id) {
      return res.status(409).json({
        success: false,
        message: `QR tag ${tag.tagCode} is already registered to another customer`,
      });
    }

    const scopedUserIds = await getScopedUserIds(req);
    if (
      scopedUserIds !== null &&
      !scopedUserIds.some((id) => String(id) === String(tag.assignedTo))
    ) {
      return res.status(403).json({
        success: false,
        message: `QR tag ${tag.tagCode} is not assigned to your inventory`,
      });
    }

    const pay = resolveTagPayment(tag);
    return res.status(200).json({
      success: true,
      message: `QR tag ${tag.tagCode} verified`,
      data: {
        _id: tag._id,
        tagCode: tag.tagCode,
        status: tag.status,
        isPaid: pay.isPaid,
        paymentStatus: pay.paymentStatus,
        canActivateTag: canActivateQrRole(req.roleKey),
      },
    });
  } catch (error) {
    console.error("verifyCustomerQr error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify QR tag",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/customers/:id/link-qr
 * Links and optionally marks paid / activates an available QR tag for an existing customer.
 */
export const linkQrToCustomer = async (req, res) => {
  try {
    const { id } = req.params;
    const assetScope = await getScopedAssetIds(req);
    if (
      assetScope !== null &&
      !assetScope.customerIds.some((cid) => String(cid) === String(id))
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only link QR tags to customers within your inventory scope",
      });
    }

    const customer = await Customer.findById(id);
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    const {
      tag_id = "",
      tagCode = "",
      vehicle_number = "",
      vehicle_type = "Car",
      vehicle_model = "",
      markTagPaid = false,
      activateTag = false,
    } = req.body;

    if (!tag_id && !tagCode) {
      return res.status(400).json({
        success: false,
        message: "Please scan or select a QR tag",
      });
    }

    const { tagCode: parsedCode, qrToken } = extractScannedTagIdentifier(tagCode);
    const linkedTag = tag_id
      ? await QRTag.findById(tag_id)
      : await QRTag.findOne({
          $or: [
            ...(parsedCode ? [{ tagCode: parsedCode }] : []),
            ...(qrToken ? [{ qrToken }] : []),
          ],
        });

    if (!linkedTag) {
      return res.status(404).json({ success: false, message: "Selected QR tag not found" });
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
        message: `QR tag ${linkedTag.tagCode} is blocked and cannot be assigned`,
      });
    }

    const scopedUserIds = await getScopedUserIds(req);
    if (
      scopedUserIds !== null &&
      !scopedUserIds.some((uid) => String(uid) === String(linkedTag.assignedTo))
    ) {
      return res.status(403).json({
        success: false,
        message: `QR tag ${linkedTag.tagCode} is not assigned to your inventory`,
      });
    }

    let vehicleDoc = null;
    const cleanVehicleNumber = String(vehicle_number || "").toUpperCase().trim();
    if (cleanVehicleNumber) {
      vehicleDoc = await Vehicle.create({
        customer_id: customer._id,
        vehicle_number: cleanVehicleNumber,
        vehicle_type: String(vehicle_type || "Car").trim(),
        vehicle_model: String(vehicle_model || "").trim(),
        is_active: true,
      });
    } else {
      vehicleDoc = await Vehicle.findOne({ customer_id: customer._id }).sort({ createdAt: -1 });
    }

    const allowPayVerify = canActivateQrRole(req.roleKey);
    const existingPay = resolveTagPayment(linkedTag);
    const willBePaid = existingPay.isPaid || Boolean(markTagPaid);

    linkedTag.customer_id = customer._id;
    if (vehicleDoc) {
      linkedTag.vehicle_id = vehicleDoc._id;
      linkedTag.vehicleDetails = {
        ...(linkedTag.vehicleDetails || {}),
        vehicleNumber: vehicleDoc.vehicle_number,
        makeModel: vehicleDoc.vehicle_model,
        vehicleType: vehicleDoc.vehicle_type,
      };
    }
    linkedTag.soldBy = req.user._id;
    linkedTag.soldAt = new Date();
    linkedTag.claimedAt = new Date();

    if (willBePaid && !existingPay.isPaid) {
      linkedTag.isPaid = true;
      linkedTag.paymentStatus = "PAID";
      linkedTag.paymentVerifiedBy = req.user._id;
      linkedTag.purchaseInfo = {
        ...(linkedTag.purchaseInfo || {}),
        isPaid: true,
        paymentStatus: "PAID",
      };
    }

    if (allowPayVerify && willBePaid && Boolean(activateTag)) {
      linkedTag.status = "activated";
      linkedTag.activatedAt = new Date();
      linkedTag.activatedBy = req.user._id;
    } else if (!ACTIVE_TAG_STATUSES.includes(linkedTag.status)) {
      linkedTag.status = "assigned";
    }

    await linkedTag.save();

    return res.status(200).json({
      success: true,
      message: `Linked QR ${linkedTag.tagCode} to ${customer.full_name || customer.name}`,
      data: {
        tagCode: linkedTag.tagCode,
        isPaid: resolveTagPayment(linkedTag).isPaid,
        isActivated: resolveTagActive(linkedTag),
        vehicleNumber: vehicleDoc?.vehicle_number || "—",
      },
    });
  } catch (error) {
    console.error("linkQrToCustomer error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to link QR tag to customer",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/customers/:id/emergency-contacts
 * Adds an emergency contact to an existing customer (maximum 3 per customer).
 */
export const addCustomerEmergencyContact = async (req, res) => {
  try {
    const { id } = req.params;
    const assetScope = await getScopedAssetIds(req);
    if (
      assetScope !== null &&
      !assetScope.customerIds.some((cid) => String(cid) === String(id))
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update customers within your inventory scope",
      });
    }

    const customer = await Customer.findById(id);
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }

    const existingCount = await EmergencyContact.countDocuments({ customer_id: customer._id });
    if (existingCount >= 3) {
      return res.status(400).json({
        success: false,
        message: "Maximum 3 emergency contacts allowed per customer",
      });
    }

    const { full_name, name, mobile_number, phone, relationship = "Friend", is_primary } = req.body;
    const cleanName = String(full_name || name || "").trim();
    const cleanPhone = String(mobile_number || phone || "").trim();

    if (!cleanName || !cleanPhone) {
      return res.status(400).json({
        success: false,
        message: "Emergency contact name and mobile number are required",
      });
    }

    const allowedRelations = [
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
    const normalizedRelation = allowedRelations.includes(relationship) ? relationship : "Friend";
    const makePrimary = is_primary !== undefined ? Boolean(is_primary) : existingCount === 0;

    if (makePrimary) {
      await EmergencyContact.updateMany(
        { customer_id: customer._id },
        { $set: { is_primary: false } }
      );
    }

    const contact = await EmergencyContact.create({
      customer_id: customer._id,
      full_name: cleanName,
      mobile_number: cleanPhone,
      relationship: normalizedRelation,
      is_primary: makePrimary,
      is_active: true,
    });

    return res.status(201).json({
      success: true,
      message: "Emergency contact added successfully",
      data: {
        _id: contact._id,
        name: contact.full_name,
        phone: contact.mobile_number,
        alternatePhone: contact.alternate_mobile_number || "",
        relationship: contact.relationship,
        isPrimary: Boolean(contact.is_primary),
      },
    });
  } catch (error) {
    console.error("addCustomerEmergencyContact error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add emergency contact",
      error: error.message,
    });
  }
};

/**
 * DELETE /api/admin/customers/:id/emergency-contacts/:contactId
 */
export const deleteCustomerEmergencyContact = async (req, res) => {
  try {
    const { id, contactId } = req.params;
    const assetScope = await getScopedAssetIds(req);
    if (
      assetScope !== null &&
      !assetScope.customerIds.some((cid) => String(cid) === String(id))
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update customers within your inventory scope",
      });
    }

    const deleted = await EmergencyContact.findOneAndDelete({
      _id: contactId,
      customer_id: id,
    });
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Emergency contact not found",
      });
    }

    if (deleted.is_primary) {
      const nextPrimary = await EmergencyContact.findOne({ customer_id: id }).sort({
        createdAt: 1,
      });
      if (nextPrimary) {
        nextPrimary.is_primary = true;
        await nextPrimary.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Emergency contact removed",
    });
  } catch (error) {
    console.error("deleteCustomerEmergencyContact error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove emergency contact",
      error: error.message,
    });
  }
};
