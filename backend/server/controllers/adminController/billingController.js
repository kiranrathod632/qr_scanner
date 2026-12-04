import SellerOrder from "../../models/SellerOrder.js";
import Subscription from "../../models/Subscription.js";
import CommissionPayout from "../../models/CommissionPayout.js";
import User from "../../models/User.js";
import Role from "../../models/Role.js";
import QRTag from "../../models/QRTag.js";
import QRAllocation from "../../models/QRAllocation.js";
import SystemSetting from "../../models/SystemSetting.js";
import { resolveRoleKey } from "../../middlewares/authMiddleware.js";
import {
  ACTIVE_TAG_STATUSES,
  AVAILABLE_TAG_STATUSES,
  buildTagRangeQuery,
  formatDateYMD,
  getScopedAssetIds,
  getScopedUserIds,
  parseTagCode,
} from "../../lib/roleScope.js";

const parseRupeeNumber = (val) => {
  if (typeof val === "number") return val;
  const cleaned = String(val || "0").replace(/[^\d.]/g, "");
  return Number(cleaned) || 0;
};

/**
 * GET /api/admin/billing/orders
 */
export const getSellerOrders = async (req, res) => {
  try {
    const scopedUserIds = await getScopedUserIds(req);
    const filter = scopedUserIds === null ? {} : { seller_id: { $in: scopedUserIds } };
    const canApprove = ["super_admin", "admin"].includes(req.roleKey);

    const [orders, partnerRoles, availableTags] = await Promise.all([
      SellerOrder.find(filter)
        .populate("seller_id", "full_name organizationName role_id")
        .sort({ orderDate: -1, createdAt: -1 }),
      Role.find({
        $or: [
          { key: { $in: ["seller", "seller_admin"] } },
          { name: /seller|distributor|dealer/i },
        ],
      }),
      canApprove
        ? QRTag.find({ status: { $in: AVAILABLE_TAG_STATUSES } })
            .select("tagCode prefix serialNumber")
            .sort({ serialNumber: 1, tagCode: 1 })
        : Promise.resolve([]),
    ]);

    const partnerRoleIds = partnerRoles.map((r) => r._id).filter(Boolean);
    let partnerQuery = { role_id: { $in: partnerRoleIds }, is_active: true };
    if (scopedUserIds !== null) {
      partnerQuery = { ...partnerQuery, _id: { $in: scopedUserIds } };
    }
    const partners = await User.find(partnerQuery)
      .select("full_name organizationName city territory role_id")
      .populate("role_id", "name key");

    const prefixSet = new Set();
    let nextAvailablePrefix = "RT";
    let nextAvailableSerial = 10001;
    if (availableTags.length > 0) {
      const sorted = availableTags
        .map((t) => {
          const parsed = parseTagCode(t.tagCode);
          const p = (t.prefix || parsed.prefix || "RT").toUpperCase();
          const s = t.serialNumber || parsed.serialNumber || 0;
          prefixSet.add(p);
          return { prefix: p, serial: s };
        })
        .sort((a, b) => a.serial - b.serial);
      nextAvailablePrefix = sorted[0].prefix;
      nextAvailableSerial = sorted[0].serial || 10001;
    }

    const formattedOrders = orders.map((o) => {
      const derivedApproval =
        o.approvalStatus ||
        (o.allocation_id || o.dispatchStatus !== "Pending Admin Approval"
          ? "Approved"
          : "Pending Approval");

      return {
        _id: o._id,
        id: o.orderCode,
        seller_id: o.seller_id?._id || o.seller_id,
        sellerName: o.sellerName,
        city: o.city || "India",
        packType: o.packType,
        quantity: o.quantity,
        totalAmountNumber: o.totalAmount,
        totalAmount: `₹${Number(o.totalAmount || 0).toLocaleString("en-IN")}`,
        paidAmount: Number(o.paidAmount || 0),
        paymentMode: o.paymentMode,
        orderDate: formatDateYMD(o.orderDate),
        dispatchStatus: o.dispatchStatus,
        paymentStatus: o.paymentStatus,
        approvalStatus: derivedApproval,
        requesterRole: o.requesterRole || "",
        tagRange: o.tagRange || "",
        rejectedReason: o.rejectedReason || "",
        approvedAt: o.approvedAt ? formatDateYMD(o.approvedAt) : "",
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        orders: formattedOrders,
        partners: partners.map((p) => ({
          _id: p._id,
          name: p.organizationName || p.full_name,
          city: p.city || p.territory || "India",
          roleKey: resolveRoleKey(p.role_id),
        })),
        canApprove,
        pendingApprovalCount: formattedOrders.filter(
          (o) => o.approvalStatus === "Pending Approval"
        ).length,
        stockInfo: {
          availableCount: availableTags.length,
          nextAvailablePrefix,
          nextAvailableSerial,
          availablePrefixes: Array.from(prefixSet),
        },
      },
    });
  } catch (error) {
    console.error("getSellerOrders error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch seller orders",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/billing/orders
 * Sellers & Seller Admins submit stock order requests that require Super Admin / Admin approval before QR allocation.
 */
export const createSellerOrder = async (req, res) => {
  try {
    const { seller_id, sellerName, quantity, totalAmount, paymentMode, packType } = req.body;
    const qty = Number(quantity);
    if (!qty || qty < 1) {
      return res.status(400).json({ success: false, message: "Valid quantity is required" });
    }

    let partner = null;
    if (req.roleKey === "seller") {
      partner = req.user;
    } else if (req.roleKey === "seller_admin") {
      if (seller_id && String(seller_id) !== String(req.user._id)) {
        const child = await User.findOne({ _id: seller_id, parentUserId: req.user._id }).populate(
          "role_id",
          "name key"
        );
        if (!child) {
          return res.status(403).json({
            success: false,
            message: "You can only place stock orders for yourself or your own managed sellers",
          });
        }
        partner = child;
      } else {
        partner = req.user;
      }
    } else if (seller_id) {
      partner = await User.findById(seller_id).populate("role_id", "name key");
    } else if (sellerName && String(sellerName).trim()) {
      const escaped = String(sellerName).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      partner = await User.findOne({
        $or: [
          { organizationName: new RegExp(`^${escaped}$`, "i") },
          { full_name: new RegExp(`^${escaped}$`, "i") },
        ],
      }).populate("role_id", "name key");
    } else if (
      !["super_admin", "admin", "ops_manager", "finance", "support_lead"].includes(req.roleKey)
    ) {
      partner = req.user;
    }

    const resolvedName =
      partner?.organizationName || partner?.full_name || sellerName || "Partner Order";
    const resolvedCity = partner?.city || partner?.territory || "India";
    const requesterRole = partner?.role_id ? resolveRoleKey(partner.role_id) : req.roleKey;

    const count = await SellerOrder.countDocuments();
    const year = new Date().getFullYear();
    const orderCode = `ORD-${year}-${900 + count + 1}`;
    const amountNum = parseRupeeNumber(totalAmount || qty * 99);

    const isCreditPending =
      String(paymentMode || "").toLowerCase().includes("credit") ||
      String(paymentMode || "").toLowerCase().includes("pending");

    const order = await SellerOrder.create({
      orderCode,
      seller_id: partner?._id || null,
      sellerName: resolvedName,
      city: resolvedCity,
      packType: packType || `Custom Pack (${qty} QRs)`,
      quantity: qty,
      totalAmount: amountNum,
      paidAmount: isCreditPending ? 0 : amountNum,
      paymentMode: paymentMode || "Razorpay UPI",
      paymentStatus: isCreditPending ? "Pending" : "Paid",
      requesterRole,
      approvalStatus: "Pending Approval",
      dispatchStatus: "Pending Admin Approval",
      orderDate: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: `Order request ${order.orderCode} submitted for Super Admin / Admin approval!`,
      data: {
        _id: order._id,
        id: order.orderCode,
        seller_id: order.seller_id,
        sellerName: order.sellerName,
        city: order.city,
        packType: order.packType,
        quantity: order.quantity,
        totalAmount: `₹${order.totalAmount.toLocaleString("en-IN")}`,
        paymentMode: order.paymentMode,
        orderDate: formatDateYMD(order.orderDate),
        dispatchStatus: order.dispatchStatus,
        paymentStatus: order.paymentStatus,
        approvalStatus: order.approvalStatus,
        requesterRole: order.requesterRole,
      },
    });
  } catch (error) {
    console.error("createSellerOrder error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create stock order",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/billing/orders/:id/approve
 * Super Admin / Admin approves a Seller or Seller Admin order request and assigns QR tags to them.
 */
export const approveSellerOrder = async (req, res) => {
  try {
    if (!["super_admin", "admin"].includes(req.roleKey)) {
      return res.status(403).json({
        success: false,
        message: "Only Super Admin or Admin can approve stock orders and release QRs",
      });
    }

    const order = await SellerOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order request not found" });
    }

    if (order.approvalStatus === "Approved" || order.allocation_id) {
      return res.status(400).json({
        success: false,
        message: "This order is already approved and QRs have been allocated",
      });
    }

    if (order.approvalStatus === "Rejected") {
      return res.status(400).json({
        success: false,
        message: "Rejected orders cannot be approved",
      });
    }

    const {
      prefix,
      startSerial,
      markTagsPaid,
      paymentStatus: bodyPaymentStatus,
      seller_id: bodySellerId,
    } = req.body || {};

    let partner = null;
    const targetPartnerId = order.seller_id || bodySellerId;
    if (targetPartnerId) {
      partner = await User.findById(targetPartnerId).populate("role_id", "name key");
    }
    if (!partner && order.sellerName && String(order.sellerName).trim()) {
      const escaped = String(order.sellerName).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      partner = await User.findOne({
        $or: [
          { organizationName: new RegExp(`^${escaped}$`, "i") },
          { full_name: new RegExp(`^${escaped}$`, "i") },
        ],
      }).populate("role_id", "name key");
    }

    if (!partner) {
      return res.status(400).json({
        success: false,
        message:
          "Order does not reference a valid Seller or Seller Admin account. Please select a target Seller / Seller Admin when approving.",
      });
    }

    if (!order.seller_id || String(order.seller_id) !== String(partner._id)) {
      order.seller_id = partner._id;
      order.sellerName = partner.organizationName || partner.full_name;
    }

    const partnerRoleKey = resolveRoleKey(partner.role_id);
    const assigneeType = partnerRoleKey === "seller_admin" ? "seller_admin" : "seller";
    const partnerDisplayName = partner.organizationName || partner.full_name;
    const qty = Number(order.quantity);

    const baseStatusFilter = { status: { $in: AVAILABLE_TAG_STATUSES } };

    let selectedTags = [];
    if (startSerial !== undefined && startSerial !== "" && startSerial !== null) {
      const start = Number(startSerial);
      if (!Number.isInteger(start) || start < 1) {
        return res.status(400).json({ success: false, message: "Valid startSerial is required" });
      }
      let resolvedPrefix = String(prefix || "").trim().toUpperCase();
      if (!resolvedPrefix) {
        const sample = await QRTag.findOne(baseStatusFilter)
          .sort({ serialNumber: 1, tagCode: 1 })
          .select("prefix tagCode");
        resolvedPrefix = sample?.prefix || parseTagCode(sample?.tagCode).prefix || "RT";
      }
      const end = start + qty - 1;
      const rangeTags = await QRTag.find(
        buildTagRangeQuery({
          prefix: resolvedPrefix,
          start,
          end,
          statusFilter: baseStatusFilter,
        })
      ).sort({ serialNumber: 1, tagCode: 1 });

      if (rangeTags.length < qty) {
        const [totalAvail, firstAvail] = await Promise.all([
          QRTag.countDocuments(baseStatusFilter),
          QRTag.findOne(baseStatusFilter)
            .sort({ serialNumber: 1, tagCode: 1 })
            .select("tagCode serialNumber"),
        ]);
        return res.status(400).json({
          success: false,
          message:
            totalAvail === 0
              ? "No assignable QR tags in warehouse stock. Generate a QR batch first."
              : `Found only ${rangeTags.length} available QR tag(s) in ${resolvedPrefix}-${start} to ${resolvedPrefix}-${end} (requested ${qty}). Available stock starts at ${firstAvail?.tagCode} (${totalAvail} total available).`,
        });
      }
      selectedTags = rangeTags.slice(0, qty);
    } else {
      const autoQuery = {
        ...baseStatusFilter,
        ...(prefix && String(prefix).trim()
          ? { prefix: String(prefix).trim().toUpperCase() }
          : {}),
      };
      selectedTags = await QRTag.find(autoQuery)
        .sort({ serialNumber: 1, tagCode: 1 })
        .limit(qty);

      if (selectedTags.length < qty) {
        return res.status(400).json({
          success: false,
          message:
            selectedTags.length === 0
              ? "No available QR tags in warehouse stock. Please generate a QR batch first."
              : `Insufficient available QR tags in warehouse stock: requested ${qty}, only ${selectedTags.length} available.`,
        });
      }
    }

    const isPaidAlloc =
      markTagsPaid !== undefined
        ? Boolean(markTagsPaid)
        : bodyPaymentStatus !== undefined
        ? String(bodyPaymentStatus).toUpperCase() === "PAID"
        : false;

    const tagPayStatus = isPaidAlloc ? "PAID" : "UNPAID";

    const tagSetFields = {
      assignedTo: partner._id,
      assignedToName: partnerDisplayName,
      assignedBy: req.user._id,
      assignedAt: new Date(),
      status: "with_seller",
      isPaid: isPaidAlloc,
      paymentStatus: tagPayStatus,
      "purchaseInfo.isPaid": isPaidAlloc,
      "purchaseInfo.paymentStatus": tagPayStatus,
      ...(isPaidAlloc
        ? {
            paymentVerifiedBy: req.user._id,
            soldBy: req.user._id,
            soldAt: new Date(),
            paymentMode: order.paymentMode || "Approved Order",
          }
        : {}),
    };

    await QRTag.updateMany(
      { _id: { $in: selectedTags.map((t) => t._id) } },
      { $set: tagSetFields }
    );

    const firstTag = selectedTags[0];
    const lastTag = selectedTags[selectedTags.length - 1];
    const firstParsed = parseTagCode(firstTag.tagCode);
    const lastParsed = parseTagCode(lastTag.tagCode);
    const startSerialNum = firstTag.serialNumber || firstParsed.serialNumber || 0;
    const endSerialNum = lastTag.serialNumber || lastParsed.serialNumber || startSerialNum;
    const resolvedPrefix = (firstTag.prefix || firstParsed.prefix || "RT").toUpperCase();
    const tagRange = `${firstTag.tagCode} - ${lastTag.tagCode}`;

    const allocCount = await QRAllocation.countDocuments();
    const year = new Date().getFullYear();
    const allocationCode = `ALC-${year}-${String(allocCount + 1).padStart(2, "0")}`;

    const allocation = await QRAllocation.create({
      allocationCode,
      assigneeType,
      assigneeId: partner._id,
      assigneeName: partnerDisplayName,
      managerName: partner.full_name,
      phone: partner.mobile_number || "",
      city: partner.city || partner.territory || "India",
      startSerial: startSerialNum,
      endSerial: endSerialNum,
      tagRange,
      quantity: selectedTags.length,
      status: assigneeType === "seller_admin" ? "Received by Distributor" : "Dispatched",
      order_id: order._id,
      totalAmount: order.totalAmount,
      paidAmount: order.paidAmount || (order.paymentStatus === "Paid" ? order.totalAmount : 0),
      paymentStatus:
        order.paymentStatus === "Paid"
          ? "Paid"
          : order.paymentStatus === "Partial"
          ? "Partial"
          : "Pending",
      allocatedBy: req.user._id,
    });

    order.approvalStatus = "Approved";
    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
    order.dispatchStatus = "Approved & QRs Assigned";
    order.tagRange = tagRange;
    order.prefix = resolvedPrefix;
    order.startSerial = startSerialNum;
    order.endSerial = endSerialNum;
    order.allocation_id = allocation._id;
    await order.save();

    if (assigneeType === "seller_admin") {
      const totalAssignedNow = await QRTag.countDocuments({ assignedTo: partner._id });
      if (totalAssignedNow > (partner.allocatedQuota || 0)) {
        partner.allocatedQuota = totalAssignedNow;
        await partner.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: `Approved order ${order.orderCode} and allocated ${selectedTags.length} QRs (${tagRange}) to ${partnerDisplayName}`,
      data: {
        order,
        allocation,
        tagRange,
      },
    });
  } catch (error) {
    console.error("approveSellerOrder error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to approve order and allocate QRs",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/billing/orders/:id/reject
 * Super Admin / Admin rejects a pending Seller or Seller Admin stock order request.
 */
export const rejectSellerOrder = async (req, res) => {
  try {
    if (!["super_admin", "admin"].includes(req.roleKey)) {
      return res.status(403).json({
        success: false,
        message: "Only Super Admin or Admin can reject stock orders",
      });
    }

    const order = await SellerOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order request not found" });
    }

    if (order.approvalStatus === "Approved") {
      return res.status(400).json({
        success: false,
        message: "Approved orders cannot be rejected",
      });
    }

    order.approvalStatus = "Rejected";
    order.dispatchStatus = "Rejected by Admin";
    order.rejectedReason = String(req.body?.reason || "Rejected by Admin").trim();
    order.approvedBy = req.user._id;
    order.approvedAt = new Date();
    await order.save();

    return res.status(200).json({
      success: true,
      message: `Order ${order.orderCode} rejected`,
      data: order,
    });
  } catch (error) {
    console.error("rejectSellerOrder error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reject stock order",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/billing/orders/:id
 */
export const updateSellerOrder = async (req, res) => {
  try {
    const order = await SellerOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }
    const { paymentStatus, dispatchStatus } = req.body;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (dispatchStatus) order.dispatchStatus = dispatchStatus;
    await order.save();
    return res.status(200).json({ success: true, message: "Order updated", data: order });
  } catch (error) {
    console.error("updateSellerOrder error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update order",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/billing/subscriptions
 */
export const getSubscriptions = async (req, res) => {
  try {
    const assetScope = await getScopedAssetIds(req);
    const filter =
      assetScope === null
        ? {}
        : {
            $or: [
              { customer_id: { $in: assetScope.customerIds } },
              { vehicle_id: { $in: assetScope.vehicleIds } },
            ],
          };

    const subs = await Subscription.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      data: subs.map((s) => ({
        _id: s._id,
        id: s.subCode,
        customerName: s.customerName,
        phone: s.phone,
        vehicleNo: s.vehicleNo,
        planName: s.planName,
        amount: `₹${Number(s.amount || 0).toLocaleString("en-IN")}`,
        startDate: formatDateYMD(s.startDate),
        expiryDate: formatDateYMD(s.expiryDate),
        autoRenew: s.autoRenew,
        status: s.status,
      })),
    });
  } catch (error) {
    console.error("getSubscriptions error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch subscriptions",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/billing/commissions
 */
export const getCommissions = async (req, res) => {
  try {
    const generalSetting = await SystemSetting.findOne({ key: "general" });
    const ratePerTag = Number(generalSetting?.data?.commissionRatePerTag || 30);

    const sellerRole = await Role.findOne({ $or: [{ key: "seller" }, { name: /^seller$/i }] });
    const scopedUserIds = await getScopedUserIds(req);

    let sellerQuery = sellerRole ? { role_id: sellerRole._id } : { _id: null };
    if (scopedUserIds !== null) {
      sellerQuery = { ...sellerQuery, _id: { $in: scopedUserIds } };
    }

    const sellers = await User.find(sellerQuery).select(
      "full_name organizationName city upiId"
    );

    const rows = await Promise.all(
      sellers.map(async (sel, idx) => {
        const totalSoldTags = await QRTag.countDocuments({
          assignedTo: sel._id,
          $or: [{ status: { $in: ACTIVE_TAG_STATUSES } }, { vehicle_id: { $ne: null } }],
        });
        const totalEarned = totalSoldTags * ratePerTag;

        const payouts = await CommissionPayout.find({
          seller_id: sel._id,
          status: "Settled",
        });
        const paidAmount = payouts.reduce((sum, p) => sum + Number(p.amount || 0), 0);
        const pendingBalance = Math.max(0, totalEarned - paidAmount);

        return {
          _id: sel._id,
          id: `COM-${String(idx + 1).padStart(2, "0")}`,
          seller_id: sel._id,
          sellerName: sel.organizationName || sel.full_name,
          city: sel.city || "India",
          totalSoldTags,
          ratePerTag: `₹${ratePerTag}`,
          ratePerTagNumber: ratePerTag,
          totalEarned: `₹${totalEarned.toLocaleString("en-IN")}`,
          paidAmount: `₹${paidAmount.toLocaleString("en-IN")}`,
          paidAmountNumber: paidAmount,
          pendingBalance,
          upiId: sel.upiId || `${sel.full_name.toLowerCase().replace(/\s+/g, "")}@upi`,
        };
      })
    );

    return res.status(200).json({
      success: true,
      data: {
        ratePerTag,
        commissions: rows,
      },
    });
  } catch (error) {
    console.error("getCommissions error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load commissions ledger",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/billing/commissions/payout
 */
export const processCommissionPayout = async (req, res) => {
  try {
    const { seller_id, amount, upiId } = req.body;
    const payoutAmount = Number(amount);
    if (!seller_id || !payoutAmount || payoutAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid seller_id and positive payout amount are required",
      });
    }

    const seller = await User.findById(seller_id);
    if (!seller) {
      return res.status(404).json({ success: false, message: "Seller not found" });
    }

    const count = await CommissionPayout.countDocuments();
    const payoutCode = `PAY-${new Date().getFullYear()}-${String(count + 1).padStart(3, "0")}`;

    const payout = await CommissionPayout.create({
      payoutCode,
      seller_id: seller._id,
      sellerName: seller.organizationName || seller.full_name,
      amount: payoutAmount,
      upiId: upiId || seller.upiId || "",
      status: "Settled",
      referenceId: `UTR${Date.now().toString().slice(-8)}`,
      processedBy: req.user._id,
      paidAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: `Processed ₹${payoutAmount} payout to ${payout.sellerName}`,
      data: payout,
    });
  } catch (error) {
    console.error("processCommissionPayout error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to process payout",
      error: error.message,
    });
  }
};
