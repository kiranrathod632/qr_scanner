import QRTag from "../../models/QRTag.js";
import Vehicle from "../../models/Vehicle.js";
import User from "../../models/User.js";
import Role from "../../models/Role.js";
import ScanLog from "../../models/ScanLog.js";
import CallRecord from "../../models/CallRecord.js";
import {
  ACTIVE_TAG_STATUSES,
  getScopedAssetIds,
  getScopedTagFilter,
  getScopedUserIds,
} from "../../lib/roleScope.js";

const timeAgo = (date) => {
  if (!date) return "Just now";
  const diffMs = Date.now() - new Date(date).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

/**
 * GET /api/admin/dashboard/summary
 */
export const getDashboardSummary = async (req, res) => {
  try {
    const tagFilter = await getScopedTagFilter(req);
    const assetScope = await getScopedAssetIds(req);
    const scopedUserIds = await getScopedUserIds(req);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    // 1. Tag counts
    const [totalTags, monthlyTags] = await Promise.all([
      QRTag.countDocuments(tagFilter),
      QRTag.countDocuments({ ...tagFilter, createdAt: { $gte: monthStart } }),
    ]);

    // 2. Active vehicles
    const vehicleFilter =
      assetScope === null
        ? { is_active: true }
        : { _id: { $in: assetScope.vehicleIds }, is_active: true };
    const [activeVehicles, weeklyVehicles] = await Promise.all([
      Vehicle.countDocuments(vehicleFilter),
      Vehicle.countDocuments({ ...vehicleFilter, createdAt: { $gte: weekStart } }),
    ]);

    // 3. Sellers & Distributors
    const sellerRole = await Role.findOne({ $or: [{ key: "seller" }, { name: /^seller$/i }] });
    const distributorRole = await Role.findOne({
      $or: [{ key: "seller_admin" }, { name: /^seller admin$/i }],
    });

    let sellerQuery = sellerRole ? { role_id: sellerRole._id, is_active: true } : { _id: null };
    if (scopedUserIds !== null) {
      sellerQuery = { ...sellerQuery, _id: { $in: scopedUserIds } };
    }
    const activeSellersCount = await User.countDocuments(sellerQuery);
    const distributorsCount = distributorRole
      ? await User.countDocuments({ role_id: distributorRole._id, is_active: true })
      : 0;

    // 4. Scans & Calls
    const scanFilter =
      assetScope === null
        ? {}
        : {
            $or: [
              { tag_id: { $in: assetScope.tagIds } },
              { tagCode: { $in: assetScope.tagCodes } },
            ],
          };

    const [todayScans, recentScanDocs, totalCalls, connectedCalls] = await Promise.all([
      ScanLog.countDocuments({ ...scanFilter, scannedAt: { $gte: todayStart } }),
      ScanLog.find(scanFilter).sort({ scannedAt: -1 }).limit(5),
      CallRecord.countDocuments(scanFilter),
      CallRecord.countDocuments({ ...scanFilter, status: "Connected" }),
    ]);

    const maskedCallRate =
      totalCalls > 0 ? `${((connectedCalls / totalCalls) * 100).toFixed(1)}%` : "100%";

    const recentScans = recentScanDocs.map((s) => ({
      id: s.scanCode,
      tagId: s.tagCode,
      vehicleNo: s.vehicleNo,
      vehicleName: s.vehicleName || "Registered Vehicle",
      reason: s.reason,
      time: timeAgo(s.scannedAt),
      scannerCity: s.scannerCity || s.location || "India",
      status: s.status || s.outcome,
    }));

    // 5. Top Sellers leaderboard
    const sellers = await User.find(sellerQuery).limit(20);
    const topSellersRaw = await Promise.all(
      sellers.map(async (sel) => {
        const assignedCount = await QRTag.countDocuments({ assignedTo: sel._id });
        const soldCount = await QRTag.countDocuments({
          assignedTo: sel._id,
          $or: [{ status: { $in: ACTIVE_TAG_STATUSES } }, { vehicle_id: { $ne: null } }],
        });
        return {
          id: sel._id,
          shopName: sel.organizationName || sel.full_name,
          city: sel.city || sel.territory || "India",
          soldCount,
          quotaCount: assignedCount || sel.allocatedQuota || 0,
          revenueNumber: soldCount * 299,
          revenue: `₹${(soldCount * 299).toLocaleString("en-IN")}`,
        };
      })
    );

    const topSellers = topSellersRaw
      .sort((a, b) => b.soldCount - a.soldCount)
      .slice(0, 3);

    return res.status(200).json({
      success: true,
      data: {
        stats: {
          totalGeneratedQRs: totalTags,
          monthlyGeneratedQRs: monthlyTags,
          activeVehicles,
          weeklyVehicles,
          activeSellers: activeSellersCount,
          distributorsCount,
          todayScans,
          maskedCallRate,
        },
        recentScans,
        topSellers,
      },
    });
  } catch (error) {
    console.error("getDashboardSummary error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load dashboard summary",
      error: error.message,
    });
  }
};
