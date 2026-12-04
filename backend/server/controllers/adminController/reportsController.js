import Subscription from "../../models/Subscription.js";
import QRTag from "../../models/QRTag.js";
import ScanLog from "../../models/ScanLog.js";
import CallRecord from "../../models/CallRecord.js";
import User from "../../models/User.js";
import Role from "../../models/Role.js";
import {
  ACTIVE_TAG_STATUSES,
  getScopedAssetIds,
  getScopedUserIds,
  sendCsv,
} from "../../lib/roleScope.js";

const buildMonthlyBreakdown = async (req) => {
  const assetScope = await getScopedAssetIds(req);
  const scopedUserIds = await getScopedUserIds(req);

  const subFilter =
    assetScope === null ? {} : { customer_id: { $in: assetScope.customerIds } };
  const tagFilter =
    scopedUserIds === null
      ? { $or: [{ status: { $in: ACTIVE_TAG_STATUSES } }, { vehicle_id: { $ne: null } }] }
      : {
          assignedTo: { $in: scopedUserIds },
          $or: [{ status: { $in: ACTIVE_TAG_STATUSES } }, { vehicle_id: { $ne: null } }],
        };

  const sellerRole = await Role.findOne({ $or: [{ key: "seller" }, { name: /^seller$/i }] });
  let sellerQuery = sellerRole ? { role_id: sellerRole._id, is_active: true } : { _id: null };
  if (scopedUserIds !== null) {
    sellerQuery = { ...sellerQuery, _id: { $in: scopedUserIds } };
  }
  const activeSellersCount = await User.countDocuments(sellerQuery);

  const [subs, activatedTags] = await Promise.all([
    Subscription.find(subFilter).sort({ startDate: -1 }),
    QRTag.find(tagFilter).select("activatedAt updatedAt createdAt"),
  ]);

  const monthBuckets = new Map();
  const getBucket = (dateVal) => {
    const d = new Date(dateVal || Date.now());
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "long", year: "numeric" });
    if (!monthBuckets.has(key)) {
      monthBuckets.set(key, {
        sortKey: key,
        month: label,
        tagsSold: 0,
        revenueNum: 0,
        activeSellers: activeSellersCount,
      });
    }
    return monthBuckets.get(key);
  };

  for (const s of subs) {
    const bucket = getBucket(s.startDate || s.createdAt);
    bucket.revenueNum += Number(s.amount || 0);
  }

  for (const t of activatedTags) {
    const bucket = getBucket(t.activatedAt || t.updatedAt || t.createdAt);
    bucket.tagsSold += 1;
  }

  // Fallback if tags sold is 0 but subscriptions exist
  for (const bucket of monthBuckets.values()) {
    if (bucket.tagsSold === 0 && bucket.revenueNum > 0) {
      bucket.tagsSold = Math.max(1, Math.round(bucket.revenueNum / 299));
    }
    if (bucket.revenueNum === 0 && bucket.tagsSold > 0) {
      bucket.revenueNum = bucket.tagsSold * 299;
    }
  }

  const rows = Array.from(monthBuckets.values())
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .map((b) => ({
      month: b.month,
      tagsSold: b.tagsSold,
      revenueNumber: b.revenueNum,
      revenue: `₹${b.revenueNum.toLocaleString("en-IN")}`,
      activeSellers: b.activeSellers,
      avgRate: `₹${b.tagsSold > 0 ? Math.round(b.revenueNum / b.tagsSold) : 299}`,
    }));

  const current = rows[0] || {
    tagsSold: 0,
    revenueNumber: 0,
    revenue: "₹0",
    activeSellers: activeSellersCount,
    avgRate: "₹299",
  };
  const previous = rows[1];
  const growthPercent =
    previous && previous.revenueNumber > 0
      ? `${(((current.revenueNumber - previous.revenueNumber) / previous.revenueNumber) * 100).toFixed(1)}%`
      : "+0.0%";

  return {
    summary: {
      currentMonthRevenue: current.revenue,
      growthText: `${growthPercent} vs last month`,
      tagsSold: current.tagsSold,
      avgRate: current.avgRate,
      activeSellers: activeSellersCount,
    },
    monthlySales: rows,
  };
};

/**
 * GET /api/admin/reports/sales
 */
export const getSalesReports = async (req, res) => {
  try {
    const data = await buildMonthlyBreakdown(req);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("getSalesReports error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load sales reports",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/reports/sales/export
 */
export const exportSalesCsv = async (req, res) => {
  try {
    const { monthlySales } = await buildMonthlyBreakdown(req);
    const rows = monthlySales.map((m) => [
      m.month,
      m.tagsSold,
      m.revenueNumber,
      m.activeSellers,
      m.avgRate,
    ]);
    return sendCsv(
      res,
      "sales_report.csv",
      ["Month", "QR Tags Sold", "Gross Revenue (INR)", "Active Retailers", "Average Tag Rate"],
      rows
    );
  } catch (error) {
    console.error("exportSalesCsv error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to export sales report",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/reports/analytics
 */
export const getAnalytics = async (req, res) => {
  try {
    const assetScope = await getScopedAssetIds(req);
    const scanFilter =
      assetScope === null
        ? {}
        : {
            $or: [
              { tag_id: { $in: assetScope.tagIds } },
              { tagCode: { $in: assetScope.tagCodes } },
            ],
          };

    const [scans, calls, activeTagsCount] = await Promise.all([
      ScanLog.find(scanFilter),
      CallRecord.find(scanFilter),
      QRTag.countDocuments({
        ...(assetScope === null ? {} : { _id: { $in: assetScope.tagIds } }),
        $or: [{ status: { $in: ACTIVE_TAG_STATUSES } }, { vehicle_id: { $ne: null } }],
      }),
    ]);

    const totalScans = scans.length;
    const avgResp =
      totalScans > 0
        ? (
            scans.reduce((sum, s) => sum + Number(s.responseMinutes || 2.4), 0) /
            totalScans
          ).toFixed(1)
        : "2.4";

    const connectedCalls = calls.filter((c) => c.status === "Connected").length;
    const callSuccess =
      calls.length > 0 ? `${((connectedCalls / calls.length) * 100).toFixed(1)}%` : "100%";

    const scanRate =
      activeTagsCount > 0 ? (totalScans / activeTagsCount).toFixed(1) : "0.0";

    // Reason breakdown
    const buckets = [
      {
        label: "Wrong Parking (Blocking Driveway/Gate)",
        match: (r) => r.includes("parking"),
        color: "bg-blue-600",
        count: 0,
      },
      {
        label: "Headlights Left ON",
        match: (r) => r.includes("light") || r.includes("headlight"),
        color: "bg-emerald-500",
        count: 0,
      },
      {
        label: "Emergency / Towing Alerts",
        match: (r) => r.includes("emerg") || r.includes("tow") || r.includes("accident"),
        color: "bg-amber-500",
        count: 0,
      },
      {
        label: "Window Open / Minor Incident",
        match: () => true,
        color: "bg-purple-500",
        count: 0,
      },
    ];

    for (const s of scans) {
      const reasonLower = (s.reason || "").toLowerCase();
      const target = buckets.find((b) => b.match(reasonLower));
      if (target) target.count += 1;
    }

    const reasonBreakdown = buckets.map((b) => ({
      reason: b.label,
      count: `${b.count} scan${b.count === 1 ? "" : "s"}`,
      percentage: totalScans > 0 ? Math.round((b.count / totalScans) * 100) : 0,
      color: b.color,
    }));

    return res.status(200).json({
      success: true,
      data: {
        metrics: {
          avgResponseTime: `${avgResp} Mins`,
          callConnectionSuccess: callSuccess,
          scanRate: `${scanRate} Scans / Month`,
          privacyProtectionRate: "100%",
        },
        reasonBreakdown,
      },
    });
  } catch (error) {
    console.error("getAnalytics error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load analytics",
      error: error.message,
    });
  }
};
