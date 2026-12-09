import crypto from "node:crypto";
import QRBatch from "../../models/QRBatch.js";
import QRTag from "../../models/QRTag.js";
import QRAllocation from "../../models/QRAllocation.js";
import User from "../../models/User.js";
import Role from "../../models/Role.js";
import { resolveRoleKey } from "../../middlewares/authMiddleware.js";
import {
  ACTIVE_TAG_STATUSES,
  AVAILABLE_TAG_STATUSES,
  BLOCKED_TAG_STATUSES,
  SELLER_TAG_STATUSES,
  buildTagRangeQuery,
  canActivateQrRole,
  formatDateYMD,
  getScopedTagFilter,
  getScopedUserIds,
  parseTagCode,
  resolveTagActive,
  resolveTagPayment,
  sendCsv,
} from "../../lib/roleScope.js";

const SCAN_BASE_URL =
  process.env.CUSTOMER_FRONTEND_URL ||
  process.env.WEBSITE_URL ||
  "https://ridetag.in";

const populateInventoryQuery = (query) =>
  query
    .populate({
      path: "assignedTo",
      select: "full_name organizationName city territory mobile_number role_id",
      populate: { path: "role_id", select: "name key" },
    })
    .populate("vehicle_id", "vehicle_number vehicle_model")
    .populate("customer_id", "full_name name mobile_number");

const mapTagToInventoryRow = (tag) => {
  const statusMap = {
    available: "Warehouse Stock",
    UNCLAIMED: "Warehouse Stock",
    with_seller: "With Seller",
    assigned: "With Seller",
    ASSIGNED_TO_SELLER: "With Seller",
    activated: "Activated",
    ACTIVE: "Activated",
    CLAIMED: "Activated",
    blocked: "Blocked",
    SUSPENDED: "Blocked",
    INACTIVE: "Blocked",
  };
  const vehicleNo = tag.vehicle_id?.vehicle_number || tag.vehicleDetails?.vehicleNumber || "";
  const vehicleModel = tag.vehicle_id?.vehicle_model || tag.vehicleDetails?.model || "";
  const linkedVehicle = vehicleNo
    ? `${vehicleNo}${vehicleModel ? ` (${vehicleModel})` : ""}`
    : "Unassigned";

  const isSeller = SELLER_TAG_STATUSES.includes(tag.status);
  const ownerName =
    tag.customer_id?.full_name ||
    tag.customer_id?.name ||
    tag.vehicleDetails?.ownerName ||
    (isSeller ? "Pending Sale" : "—");

  const payment = resolveTagPayment(tag);
  const isBlocked = BLOCKED_TAG_STATUSES.includes(tag.status);
  const isActivated = resolveTagActive(tag);
  const mappedStatus = isBlocked
    ? "Blocked"
    : isActivated
    ? "Activated"
    : statusMap[tag.status] || "Warehouse Stock";

  const assignedUser =
    tag.assignedTo && typeof tag.assignedTo === "object" && tag.assignedTo._id
      ? tag.assignedTo
      : null;
  const assignedToId = assignedUser
    ? String(assignedUser._id)
    : tag.assignedTo
    ? String(tag.assignedTo)
    : "";
  const hasAssignee = Boolean(assignedToId);
  const assignedToRoleKey = assignedUser?.role_id ? resolveRoleKey(assignedUser.role_id) : "";
  const assignedToRole =
    assignedToRoleKey === "seller_admin"
      ? "Seller Admin"
      : assignedToRoleKey === "seller"
      ? "Seller"
      : hasAssignee
      ? "Partner"
      : "Warehouse";

  return {
    _id: tag._id,
    tagId: tag.tagCode,
    serialNumber: tag.serialNumber || parseTagCode(tag.tagCode).serialNumber,
    status: mappedStatus,
    activeStatus: isActivated ? "Active" : "Deactive",
    isActivated,
    isBlocked,
    rawStatus: tag.status,
    isPaid: payment.isPaid,
    paymentStatus: payment.paymentStatus,
    paidAmount: Number(tag.paidAmount || tag.purchaseInfo?.amountPaid || 0),
    assignedToId,
    hasAssignee,
    assignedToRoleKey,
    assignedToRole,
    assignedToPhone: assignedUser?.mobile_number || "",
    assignedToCity: assignedUser?.territory || assignedUser?.city || "",
    assignedTo:
      tag.assignedToName ||
      assignedUser?.organizationName ||
      assignedUser?.full_name ||
      "Main Warehouse",
    linkedVehicle,
    ownerName,
    assignedDate: formatDateYMD(tag.assignedAt || tag.createdAt),
    activationDate: formatDateYMD(tag.activatedAt || tag.claimedAt || (tag.vehicle_id ? tag.updatedAt : null)),
    batch: tag.batchNumber || "—",
    qrUrl: tag.qrUrl,
  };
};

/**
 * GET /api/admin/qr/batches
 */
export const getBatches = async (req, res) => {
  try {
    const [batches, allTags] = await Promise.all([
      QRBatch.find().sort({ createdAt: -1, startNum: -1 }),
      QRTag.find().select("tagCode prefix serialNumber"),
    ]);

    const nextSerialByPrefix = { RT: 10001 };
    for (const b of batches) {
      const p = (b.prefix || "RT").toUpperCase();
      nextSerialByPrefix[p] = Math.max(nextSerialByPrefix[p] || 10001, (b.endNum || 0) + 1);
    }
    for (const t of allTags) {
      const parsed = parseTagCode(t.tagCode);
      const p = (t.prefix || parsed.prefix || "RT").toUpperCase();
      const s = t.serialNumber || parsed.serialNumber;
      if (s) {
        nextSerialByPrefix[p] = Math.max(nextSerialByPrefix[p] || 1, s + 1);
      }
    }

    const nextSerial = nextSerialByPrefix.RT || 10001;

    const formatted = batches.map((b) => ({
      _id: b._id,
      id: b.batchCode,
      title: b.title,
      prefix: b.prefix,
      tagRange: `${b.prefix}-${b.startNum} - ${b.prefix}-${b.endNum}`,
      startNum: b.startNum,
      endNum: b.endNum,
      quantity: b.quantity,
      createdDate: formatDateYMD(b.createdAt),
      status: b.status,
    }));

    return res.status(200).json({
      success: true,
      data: {
        batches: formatted,
        nextSerial,
        nextSerialByPrefix,
      },
    });
  } catch (error) {
    console.error("getBatches error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch QR batches",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/qr/batches
 */
export const createBatch = async (req, res) => {
  try {
    const { title, quantity = 50, prefix = "RT" } = req.body;
    const qty = Number(quantity);
    const cleanPrefix = String(prefix || "RT").trim().toUpperCase().replace(/[^A-Z0-9]/g, "") || "RT";

    if (!Number.isInteger(qty) || qty < 1 || qty > 5000) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be an integer between 1 and 5000",
      });
    }

    const [latestBatch, prefixTags] = await Promise.all([
      QRBatch.findOne({ prefix: cleanPrefix }).sort({ endNum: -1 }),
      QRTag.find({
        $or: [
          { prefix: cleanPrefix },
          { tagCode: { $regex: `^${cleanPrefix}-\\d+$`, $options: "i" } },
        ],
      }).select("tagCode serialNumber"),
    ]);

    let maxTagSerial = 0;
    for (const t of prefixTags) {
      const s = t.serialNumber || parseTagCode(t.tagCode).serialNumber || 0;
      if (s > maxTagSerial) maxTagSerial = s;
    }

    const baseDefault = cleanPrefix === "RT" ? 10001 : 1001;
    const startNum = Math.max(
      latestBatch ? latestBatch.endNum + 1 : baseDefault,
      maxTagSerial ? maxTagSerial + 1 : baseDefault
    );
    const endNum = startNum + qty - 1;

    const batchCount = await QRBatch.countDocuments();
    const year = new Date().getFullYear();
    const batchCode = `BCH-${year}-${String(batchCount + 1).padStart(2, "0")}`;

    const batch = await QRBatch.create({
      batchCode,
      title: (title || `Batch Pack ${String(batchCount + 1).padStart(2, "0")}`).trim(),
      prefix: cleanPrefix,
      startNum,
      endNum,
      quantity: qty,
      status: "Ready in Warehouse",
      generatedBy: req.user._id,
    });

    const tagDocs = [];
    for (let s = startNum; s <= endNum; s++) {
      const tagCode = `${cleanPrefix}-${s}`;
      const qrToken = crypto.randomBytes(12).toString("hex");
      tagDocs.push({
        tagCode,
        prefix: cleanPrefix,
        serialNumber: s,
        batchName: batch.title,
        batchNumber: batchCode,
        batch_id: batch._id,
        qrToken,
        qrUrl: `${SCAN_BASE_URL.replace(/\/$/, "")}/scan/${tagCode}`,
        generatedBy: req.user._id,
        assignedToName: "Main Warehouse",
        status: "available",
      });
    }

    await QRTag.insertMany(tagDocs);

    return res.status(201).json({
      success: true,
      message: "Batch generated successfully",
      data: {
        _id: batch._id,
        id: batch.batchCode,
        title: batch.title,
        prefix: batch.prefix,
        tagRange: `${cleanPrefix}-${startNum} - ${cleanPrefix}-${endNum}`,
        startNum,
        endNum,
        quantity: qty,
        createdDate: formatDateYMD(batch.createdAt),
        status: batch.status,
      },
    });
  } catch (error) {
    console.error("createBatch error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate QR batch",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/qr/batches/:batchId/tags
 */
export const getBatchTags = async (req, res) => {
  try {
    const { batchId } = req.params;
    const batch = await QRBatch.findOne({
      $or: [
        ...(batchId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: batchId }] : []),
        { batchCode: batchId.toUpperCase() },
      ],
    });

    if (!batch) {
      return res.status(404).json({
        success: false,
        message: "Batch not found",
      });
    }

    const limit = Number(req.query.limit || 200);
    const tags = await QRTag.find({
      $or: [{ batch_id: batch._id }, { batchNumber: batch.batchCode }],
    })
      .sort({ serialNumber: 1 })
      .limit(limit);

    return res.status(200).json({
      success: true,
      data: {
        batch: {
          _id: batch._id,
          id: batch.batchCode,
          title: batch.title,
          startNum: batch.startNum,
          endNum: batch.endNum,
          quantity: batch.quantity,
        },
        tags: tags.map((t) => ({
          _id: t._id,
          tagCode: t.tagCode,
          serialNumber: t.serialNumber,
          qrUrl: t.qrUrl,
          qrToken: t.qrToken,
          status: t.status,
        })),
      },
    });
  } catch (error) {
    console.error("getBatchTags error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch batch tags",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/qr/batches/:batchId/export
 */
export const exportBatchCsv = async (req, res) => {
  try {
    const { batchId } = req.params;
    const batch = await QRBatch.findOne({
      $or: [
        ...(batchId.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: batchId }] : []),
        { batchCode: batchId.toUpperCase() },
      ],
    });

    if (!batch) {
      return res.status(404).json({ success: false, message: "Batch not found" });
    }

    const tags = await QRTag.find({
      $or: [{ batch_id: batch._id }, { batchNumber: batch.batchCode }],
    }).sort({ serialNumber: 1 });

    const headers = ["Tag Code", "Batch Code", "Serial Number", "Status", "Scan URL", "Token"];
    const rows = tags.map((t) => [
      t.tagCode,
      batch.batchCode,
      t.serialNumber || "",
      t.status,
      t.qrUrl,
      t.qrToken,
    ]);

    return sendCsv(res, `${batch.batchCode}_tags.csv`, headers, rows);
  } catch (error) {
    console.error("exportBatchCsv error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to export batch",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/qr/allocations
 */
export const getAllocations = async (req, res) => {
  try {
    const scopedUserIds = await getScopedUserIds(req);
    const filter =
      scopedUserIds === null
        ? {}
        : {
            $or: [
              { assigneeId: { $in: scopedUserIds } },
              { allocatedBy: { $in: scopedUserIds } },
            ],
          };

    const allocations = await QRAllocation.find(filter).sort({ createdAt: -1 });

    // Load eligible partners & next available serial for allocation form
    const [sellerRole, sellerAdminRole] = await Promise.all([
      Role.findOne({ $or: [{ key: "seller" }, { name: /^seller$/i }] }),
      Role.findOne({ $or: [{ key: "seller_admin" }, { name: /^seller admin$/i }] }),
    ]);

    let sellerQuery = sellerRole ? { role_id: sellerRole._id, is_active: true } : { _id: null };
    if (req.roleKey === "seller_admin") {
      sellerQuery = { ...sellerQuery, parentUserId: req.user._id };
    }
    const sellers = await User.find(sellerQuery).select("full_name organizationName city mobile_number");
    const sellerAdmins =
      req.roleKey === "seller_admin" || !sellerAdminRole
        ? []
        : await User.find({ role_id: sellerAdminRole._id, is_active: true }).select(
            "full_name organizationName territory city mobile_number"
          );

    const availableTagFilter =
      req.roleKey === "seller_admin"
        ? { assignedTo: req.user._id, status: { $in: SELLER_TAG_STATUSES } }
        : { status: { $in: AVAILABLE_TAG_STATUSES } };

    const availableTags = await QRTag.find(availableTagFilter)
      .select("tagCode prefix serialNumber")
      .sort({ serialNumber: 1, tagCode: 1 });

    const scopeTagFilter =
      scopedUserIds === null ? {} : { assignedTo: { $in: scopedUserIds } };
    const scopedTags = await QRTag.find(scopeTagFilter).select(
      "status activatedAt vehicle_id vehicle vehicleDetails isPaid paymentStatus purchaseInfo soldBy assignedTo"
    );

    const activeCount = scopedTags.filter((t) => resolveTagActive(t)).length;
    const assignedCount =
      req.roleKey === "seller_admin"
        ? scopedTags.filter(
            (t) =>
              t.assignedTo &&
              String(t.assignedTo) !== String(req.user._id) &&
              !BLOCKED_TAG_STATUSES.includes(t.status)
          ).length
        : scopedTags.filter(
            (t) => Boolean(t.assignedTo) && !BLOCKED_TAG_STATUSES.includes(t.status)
          ).length;

    const availableCount = availableTags.length;
    const prefixSet = new Set();
    let firstPrefix = "RT";
    let firstSerial = 10001;

    if (availableTags.length > 0) {
      const sorted = availableTags
        .map((t) => {
          const parsed = parseTagCode(t.tagCode);
          const p = (t.prefix || parsed.prefix || "RT").toUpperCase();
          const s = t.serialNumber || parsed.serialNumber || 0;
          prefixSet.add(p);
          return { prefix: p, serial: s, tagCode: t.tagCode };
        })
        .sort((a, b) => a.serial - b.serial);

      firstPrefix = sorted[0].prefix;
      firstSerial = sorted[0].serial || 10001;
    }

    return res.status(200).json({
      success: true,
      data: {
        allocations: allocations.map((a) => ({
          _id: a._id,
          id: a.allocationCode,
          assigneeType: a.assigneeType,
          assigneeId: a.assigneeId,
          assigneeName: a.assigneeName,
          manager: a.managerName,
          phone: a.phone,
          city: a.city,
          tagRange: a.tagRange,
          quantity: a.quantity,
          assignedDate: formatDateYMD(a.createdAt),
          status: a.status,
        })),
        partners: {
          sellers: sellers.map((s) => ({
            _id: s._id,
            name: s.organizationName || s.full_name,
            manager: s.full_name,
            city: s.city || "India",
            phone: s.mobile_number || "",
          })),
          sellerAdmins: sellerAdmins.map((sa) => ({
            _id: sa._id,
            name: sa.organizationName || sa.full_name,
            manager: sa.full_name,
            city: sa.territory || sa.city || "India",
            phone: sa.mobile_number || "",
          })),
        },
        nextAvailablePrefix: firstPrefix,
        nextAvailableSerial: firstSerial,
        availablePrefixes: Array.from(prefixSet),
        availableCount,
        summary: {
          remainingCount: availableCount,
          assignedCount,
          activeCount,
        },
      },
    });
  } catch (error) {
    console.error("getAllocations error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch QR allocations",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/qr/allocations
 */
export const createAllocation = async (req, res) => {
  try {
    const {
      assigneeType,
      assigneeId,
      prefix,
      startSerial,
      quantity,
      paymentStatus = "UNPAID",
    } = req.body;
    const start = Number(startSerial);
    const qty = Number(quantity);

    if (!assigneeId || !["seller", "seller_admin"].includes(assigneeType)) {
      return res.status(400).json({
        success: false,
        message: "Valid assigneeType and assigneeId are required",
      });
    }

    if (!Number.isInteger(start) || !Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({
        success: false,
        message: "Valid startSerial and quantity are required",
      });
    }

    const partner = await User.findById(assigneeId);
    if (!partner) {
      return res.status(404).json({
        success: false,
        message: "Recipient partner not found",
      });
    }

    if (req.roleKey === "seller_admin") {
      if (assigneeType !== "seller" || String(partner.parentUserId) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: "You can only allocate stock to your own managed sellers",
        });
      }
    }

    const baseStatusFilter =
      req.roleKey === "seller_admin"
        ? { assignedTo: req.user._id, status: { $in: SELLER_TAG_STATUSES } }
        : { status: { $in: AVAILABLE_TAG_STATUSES } };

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

    const matchingTags = await QRTag.find(tagMatchQuery).select("_id tagCode serialNumber");
    if (matchingTags.length === 0) {
      const [availCount, firstAvail] = await Promise.all([
        QRTag.countDocuments(baseStatusFilter),
        QRTag.findOne(baseStatusFilter).sort({ serialNumber: 1, tagCode: 1 }).select("tagCode serialNumber"),
      ]);
      const msg =
        availCount === 0
          ? "No assignable QR tags available in stock. Please generate a QR batch first in Master Management -> QR Generate."
          : `No assignable QR tags found in serial range ${resolvedPrefix}-${start} to ${resolvedPrefix}-${end}. Available stock includes ${firstAvail?.tagCode} (${availCount} tags available).`;

      return res.status(400).json({
        success: false,
        message: msg,
      });
    }

    const partnerDisplayName = partner.organizationName || partner.full_name;
    const isPaidAlloc = String(paymentStatus).toUpperCase() === "PAID";
    const resolvedTagPayStatus = isPaidAlloc
      ? "PAID"
      : String(paymentStatus).toUpperCase() === "PENDING"
      ? "PENDING"
      : "UNPAID";

    await QRTag.updateMany(
      { _id: { $in: matchingTags.map((t) => t._id) } },
      {
        $set: {
          assignedTo: partner._id,
          assignedToName: partnerDisplayName,
          assignedBy: req.user._id,
          assignedAt: new Date(),
          status: "with_seller",
          isPaid: isPaidAlloc,
          paymentStatus: resolvedTagPayStatus,
          ...(isPaidAlloc
            ? {
                soldBy: req.user._id,
                soldAt: new Date(),
                paymentVerifiedBy: req.user._id,
              }
            : {}),
          "purchaseInfo.isPaid": isPaidAlloc,
          "purchaseInfo.paymentStatus": resolvedTagPayStatus,
        },
      }
    );

    const count = await QRAllocation.countDocuments();
    const year = new Date().getFullYear();
    const allocationCode = `ALC-${year}-${String(count + 1).padStart(2, "0")}`;

    const allocation = await QRAllocation.create({
      allocationCode,
      assigneeType,
      assigneeId: partner._id,
      assigneeName: partnerDisplayName,
      managerName: partner.full_name,
      phone: partner.mobile_number || "",
      city: partner.city || partner.territory || "India",
      startSerial: start,
      endSerial: end,
      tagRange: `${resolvedPrefix}-${start} - ${resolvedPrefix}-${end}`,
      quantity: matchingTags.length,
      paymentStatus: isPaidAlloc ? "Paid" : "Pending",
      status: assigneeType === "seller_admin" ? "Received by Distributor" : "Dispatched",
      allocatedBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: `Allocated ${matchingTags.length} tags to ${partnerDisplayName}`,
      data: {
        _id: allocation._id,
        id: allocation.allocationCode,
        assigneeType: allocation.assigneeType,
        assigneeId: allocation.assigneeId,
        assigneeName: allocation.assigneeName,
        manager: allocation.managerName,
        phone: allocation.phone,
        city: allocation.city,
        tagRange: allocation.tagRange,
        quantity: allocation.quantity,
        assignedDate: formatDateYMD(allocation.createdAt),
        status: allocation.status,
      },
    });
  } catch (error) {
    console.error("createAllocation error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to allocate QR stock",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/qr/inventory
 */
export const getInventory = async (req, res) => {
  try {
    const { status = "all", search = "", partnerId = "" } = req.query;
    const scopeFilter = await getScopedTagFilter(req);

    const tags = await populateInventoryQuery(QRTag.find(scopeFilter))
      .sort({ serialNumber: 1, createdAt: -1 })
      .limit(2000);

    const allItems = tags.map(mapTagToInventoryRow);

    // Tab counts across full scoped inventory
    const tabCounts = {
      all: allItems.length,
      warehouse: allItems.filter(
        (i) => !i.hasAssignee && !i.isActivated && !i.isBlocked && i.status === "Warehouse Stock"
      ).length,
      seller: allItems.filter((i) => i.hasAssignee && !i.isBlocked).length,
      activated: allItems.filter((i) => i.isActivated && !i.isBlocked).length,
      paid_unactivated: allItems.filter((i) => i.isPaid && !i.isActivated && !i.isBlocked).length,
      deactive: allItems.filter((i) => !i.isActivated && !i.isBlocked).length,
      blocked: allItems.filter((i) => i.isBlocked || i.status === "Blocked").length,
    };

    // Grouped partner summary (Seller / Seller Admin) for "With Sellers" view
    const sellerMap = new Map();
    for (const item of allItems) {
      if (!item.hasAssignee) continue;
      if (!sellerMap.has(item.assignedToId)) {
        sellerMap.set(item.assignedToId, {
          partnerId: item.assignedToId,
          partnerName: item.assignedTo,
          roleLabel: item.assignedToRole,
          roleKey: item.assignedToRoleKey,
          city: item.assignedToCity || "India",
          phone: item.assignedToPhone || "—",
          totalQty: 0,
          paidCount: 0,
          unpaidCount: 0,
          activeCount: 0,
          deactiveCount: 0,
          paidReadyToActivateCount: 0,
          blockedCount: 0,
          firstTag: item.tagId,
          lastTag: item.tagId,
          _minSerial: item.serialNumber || 0,
          _maxSerial: item.serialNumber || 0,
        });
      }
      const entry = sellerMap.get(item.assignedToId);
      entry.totalQty += 1;
      if (item.isPaid) entry.paidCount += 1;
      else entry.unpaidCount += 1;
      if (item.isBlocked) entry.blockedCount += 1;
      else if (item.isActivated) entry.activeCount += 1;
      else {
        entry.deactiveCount += 1;
        if (item.isPaid) entry.paidReadyToActivateCount += 1;
      }

      const sn = item.serialNumber || 0;
      if (sn && (entry._minSerial === 0 || sn < entry._minSerial)) {
        entry._minSerial = sn;
        entry.firstTag = item.tagId;
      }
      if (sn && sn >= entry._maxSerial) {
        entry._maxSerial = sn;
        entry.lastTag = item.tagId;
      }
    }

    const qLower = search.trim().toLowerCase();
    const sellerSummaries = Array.from(sellerMap.values())
      .map(({ _minSerial, _maxSerial, firstTag, lastTag, ...rest }) => ({
        ...rest,
        tagRange: firstTag === lastTag ? firstTag : `${firstTag} - ${lastTag}`,
        paymentStatus:
          rest.totalQty === 0
            ? "Unpaid"
            : rest.paidCount === rest.totalQty
            ? "Paid"
            : rest.paidCount > 0
            ? "Partial"
            : "Unpaid",
      }))
      .filter(
        (s) =>
          !qLower ||
          s.partnerName.toLowerCase().includes(qLower) ||
          s.roleLabel.toLowerCase().includes(qLower) ||
          s.city.toLowerCase().includes(qLower) ||
          s.tagRange.toLowerCase().includes(qLower)
      )
      .sort((a, b) => b.totalQty - a.totalQty);

    let items = allItems;
    if (partnerId) {
      items = items.filter((item) => item.assignedToId === String(partnerId));
    }

    if (status === "warehouse") {
      items = items.filter(
        (item) =>
          !item.hasAssignee &&
          !item.isActivated &&
          !item.isBlocked &&
          item.status === "Warehouse Stock"
      );
    } else if (status === "seller") {
      items = items.filter((item) => item.hasAssignee && !item.isBlocked);
    } else if (status === "activated") {
      items = items.filter((item) => item.isActivated && !item.isBlocked);
    } else if (status === "paid_unactivated") {
      items = items.filter((item) => item.isPaid && !item.isActivated && !item.isBlocked);
    } else if (status === "deactive") {
      items = items.filter((item) => !item.isActivated && !item.isBlocked);
    } else if (status === "blocked") {
      items = items.filter((item) => item.isBlocked || item.status === "Blocked");
    }

    if (qLower) {
      items = items.filter(
        (item) =>
          item.tagId.toLowerCase().includes(qLower) ||
          item.assignedTo.toLowerCase().includes(qLower) ||
          item.linkedVehicle.toLowerCase().includes(qLower) ||
          item.ownerName.toLowerCase().includes(qLower)
      );
    }

    return res.status(200).json({
      success: true,
      data: items,
      sellerSummaries,
      tabCounts,
    });
  } catch (error) {
    console.error("getInventory error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch QR inventory",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/qr/inventory/:id/status
 */
export const updateTagStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const allowed = [
      "available",
      "with_seller",
      "assigned",
      "activated",
      "blocked",
      "unblock",
      "UNCLAIMED",
      "ACTIVE",
      "CLAIMED",
      "SUSPENDED",
    ];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid tag status" });
    }

    const scopeFilter = await getScopedTagFilter(req);
    const tag = await QRTag.findOne({ _id: id, ...scopeFilter });
    if (!tag) {
      return res.status(404).json({ success: false, message: "QR Tag not found or not accessible" });
    }

    if (status === "blocked" || status === "SUSPENDED" || status === "unblock") {
      if (!canActivateQrRole(req.roleKey)) {
        return res.status(403).json({
          success: false,
          message: "Only Super Admin, Admin, or Seller Admin can block or unblock QR tags.",
        });
      }
    }

    if (status === "unblock") {
      if (tag.activatedAt && resolveTagPayment(tag).isPaid) {
        tag.status = "activated";
      } else if (tag.assignedTo) {
        tag.status = "with_seller";
      } else {
        tag.status = "available";
      }
    } else {
      if (ACTIVE_TAG_STATUSES.includes(status)) {
        if (!canActivateQrRole(req.roleKey)) {
          return res.status(403).json({
            success: false,
            message: "Only Super Admin, Admin, or Seller Admin can activate QR tags.",
          });
        }
        if (!resolveTagPayment(tag).isPaid) {
          return res.status(400).json({
            success: false,
            message: "Cannot activate unpaid QR tag. Payment status must be PAID first.",
          });
        }
        tag.activatedAt = tag.activatedAt || new Date();
        tag.activatedBy = req.user._id;
      }
      tag.status = status;
    }

    await tag.save();

    const populated = await populateInventoryQuery(QRTag.findById(tag._id));

    return res.status(200).json({
      success: true,
      message: status === "unblock" ? `Unblocked ${tag.tagCode}` : "Tag status updated",
      data: mapTagToInventoryRow(populated),
    });
  } catch (error) {
    console.error("updateTagStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update tag status",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/qr/inventory/bulk-activate
 * Activates multiple selected PAID QR tags at once (Super Admin / Admin / Seller Admin only)
 */
export const bulkActivateTags = async (req, res) => {
  try {
    if (!canActivateQrRole(req.roleKey)) {
      return res.status(403).json({
        success: false,
        message: "Only Super Admin, Admin, or Seller Admin can activate QR tags.",
      });
    }

    const { tagIds } = req.body || {};
    if (!Array.isArray(tagIds) || tagIds.length === 0) {
      return res.status(400).json({ success: false, message: "Select at least one QR tag" });
    }

    const scopeFilter = await getScopedTagFilter(req);
    const tags = await QRTag.find({ _id: { $in: tagIds }, ...scopeFilter });
    if (tags.length === 0) {
      return res.status(404).json({ success: false, message: "No accessible QR tags found" });
    }

    const unpaid = tags.filter((t) => !resolveTagPayment(t).isPaid);
    if (unpaid.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot activate unpaid QR tag(s): ${unpaid.map((t) => t.tagCode).slice(0, 8).join(", ")}${unpaid.length > 8 ? "..." : ""}. Only PAID tags can be activated.`,
      });
    }

    const eligible = tags.filter((t) => !BLOCKED_TAG_STATUSES.includes(t.status));
    if (eligible.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Selected tags are blocked and cannot be activated.",
      });
    }

    await QRTag.updateMany(
      { _id: { $in: eligible.map((t) => t._id) } },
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
      message: `Activated ${eligible.length} PAID QR tag(s) successfully!`,
      data: { activatedCount: eligible.length },
    });
  } catch (error) {
    console.error("bulkActivateTags error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to bulk activate QR tags",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/qr/inventory/bulk-status
 * Bulk block, unblock, or mark_paid selected QR tags (Super Admin / Admin / Seller Admin)
 */
export const bulkUpdateTagStatus = async (req, res) => {
  try {
    if (!canActivateQrRole(req.roleKey)) {
      return res.status(403).json({
        success: false,
        message: "Only Super Admin, Admin, or Seller Admin can perform bulk tag updates.",
      });
    }

    const { tagIds, action } = req.body || {};
    if (!Array.isArray(tagIds) || tagIds.length === 0) {
      return res.status(400).json({ success: false, message: "Select at least one QR tag" });
    }
    if (!["block", "unblock", "mark_paid"].includes(action)) {
      return res.status(400).json({ success: false, message: "Invalid bulk action" });
    }

    const scopeFilter = await getScopedTagFilter(req);
    const tags = await QRTag.find({ _id: { $in: tagIds }, ...scopeFilter });
    if (tags.length === 0) {
      return res.status(404).json({ success: false, message: "No accessible QR tags found" });
    }

    if (action === "block") {
      await QRTag.updateMany(
        { _id: { $in: tags.map((t) => t._id) } },
        { $set: { status: "blocked" } }
      );
      return res.status(200).json({
        success: true,
        message: `Blocked ${tags.length} QR tag(s)`,
        data: { updatedCount: tags.length },
      });
    }

    if (action === "unblock") {
      for (const t of tags) {
        if (t.activatedAt && resolveTagPayment(t).isPaid) t.status = "activated";
        else if (t.assignedTo) t.status = "with_seller";
        else t.status = "available";
        await t.save();
      }
      return res.status(200).json({
        success: true,
        message: `Unblocked ${tags.length} QR tag(s)`,
        data: { updatedCount: tags.length },
      });
    }

    if (action === "mark_paid") {
      await QRTag.updateMany(
        { _id: { $in: tags.map((t) => t._id) } },
        {
          $set: {
            isPaid: true,
            paymentStatus: "PAID",
            soldAt: new Date(),
            soldBy: req.user._id,
            paymentVerifiedBy: req.user._id,
            "purchaseInfo.isPaid": true,
            "purchaseInfo.paymentStatus": "PAID",
          },
        }
      );
      return res.status(200).json({
        success: true,
        message: `Marked ${tags.length} QR tag(s) as PAID`,
        data: { updatedCount: tags.length },
      });
    }
  } catch (error) {
    console.error("bulkUpdateTagStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to bulk update QR tags",
      error: error.message,
    });
  }
};

/**
 * PATCH /api/admin/qr/inventory/:id/payment
 * Marks a QR tag as PAID / PENDING / UNPAID
 */
export const updateTagPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentStatus = "PAID", paidAmount, paymentMode = "UPI / Cash" } = req.body;
    const normalizedStatus = String(paymentStatus).toUpperCase();
    if (!["PAID", "PENDING", "UNPAID"].includes(normalizedStatus)) {
      return res.status(400).json({ success: false, message: "Invalid paymentStatus" });
    }

    const scopeFilter = await getScopedTagFilter(req);
    const tag = await QRTag.findOne({ _id: id, ...scopeFilter });
    if (!tag) {
      return res.status(404).json({ success: false, message: "QR Tag not found or not accessible" });
    }

    const isPaidFlag = normalizedStatus === "PAID";
    tag.isPaid = isPaidFlag;
    tag.paymentStatus = normalizedStatus;
    if (paidAmount !== undefined) tag.paidAmount = Number(paidAmount);
    tag.paymentMode = paymentMode;
    tag.purchaseInfo = {
      ...(tag.purchaseInfo || {}),
      isPaid: isPaidFlag,
      paymentStatus: normalizedStatus,
      amountPaid: paidAmount !== undefined ? Number(paidAmount) : tag.purchaseInfo?.amountPaid || 0,
    };

    if (isPaidFlag) {
      tag.soldAt = tag.soldAt || new Date();
      tag.soldBy = tag.soldBy || req.user._id;
      tag.paymentVerifiedBy = req.user._id;
    }

    await tag.save();

    const populated = await populateInventoryQuery(QRTag.findById(tag._id));

    return res.status(200).json({
      success: true,
      message: `Tag ${tag.tagCode} marked as ${normalizedStatus}`,
      data: mapTagToInventoryRow(populated),
    });
  } catch (error) {
    console.error("updateTagPayment error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update tag payment status",
      error: error.message,
    });
  }
};

/**
 * POST /api/admin/qr/inventory/:id/activate
 * Activates a QR tag ONLY if its paymentStatus is PAID and caller is Super Admin / Admin / Seller Admin
 */
export const activateTag = async (req, res) => {
  try {
    if (!canActivateQrRole(req.roleKey)) {
      return res.status(403).json({
        success: false,
        message: "Only Super Admin, Admin, or Seller Admin can activate QR tags.",
      });
    }

    const scopeFilter = await getScopedTagFilter(req);
    const tag = await QRTag.findOne({ _id: req.params.id, ...scopeFilter });
    if (!tag) {
      return res.status(404).json({ success: false, message: "QR Tag not found or not accessible" });
    }

    if (!resolveTagPayment(tag).isPaid) {
      return res.status(400).json({
        success: false,
        message: `Cannot activate ${tag.tagCode}. Payment status must be PAID first.`,
      });
    }

    if (BLOCKED_TAG_STATUSES.includes(tag.status)) {
      return res.status(400).json({
        success: false,
        message: `Tag ${tag.tagCode} is blocked and cannot be activated.`,
      });
    }

    tag.status = "activated";
    tag.activatedAt = new Date();
    tag.activatedBy = req.user._id;
    await tag.save();

    const populated = await populateInventoryQuery(QRTag.findById(tag._id));

    return res.status(200).json({
      success: true,
      message: `QR Tag ${tag.tagCode} activated successfully!`,
      data: mapTagToInventoryRow(populated),
    });
  } catch (error) {
    console.error("activateTag error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to activate QR tag",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/qr/inventory/export
 */
export const exportInventoryCsv = async (req, res) => {
  try {
    if (req.roleKey === "seller") {
      return res.status(403).json({
        success: false,
        message: "Print & Export is disabled for Seller accounts",
      });
    }
    const scopeFilter = await getScopedTagFilter(req);
    const tags = await QRTag.find(scopeFilter)
      .populate("assignedTo", "full_name organizationName")
      .populate("vehicle_id", "vehicle_number vehicle_model")
      .populate("customer_id", "full_name name")
      .sort({ serialNumber: 1 });

    const rows = tags.map((t) => {
      const r = mapTagToInventoryRow(t);
      return [r.tagId, r.batch, r.assignedTo, r.linkedVehicle, r.ownerName, r.activationDate, r.status];
    });

    return sendCsv(
      res,
      "qr_inventory.csv",
      ["Tag Code", "Batch", "Assigned To", "Linked Vehicle", "Owner Name", "Activation Date", "Status"],
      rows
    );
  } catch (error) {
    console.error("exportInventoryCsv error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to export inventory",
      error: error.message,
    });
  }
};
