import ScanLog from "../../models/ScanLog.js";
import AlertLog from "../../models/AlertLog.js";
import CallRecord from "../../models/CallRecord.js";
import {
  formatDateTime,
  getScopedAssetIds,
  sendCsv,
} from "../../lib/roleScope.js";

const buildScanScopeFilter = (assetScope) => {
  if (assetScope === null) return {};
  return {
    $or: [
      { tag_id: { $in: assetScope.tagIds } },
      { tagCode: { $in: assetScope.tagCodes } },
      { customer_id: { $in: assetScope.customerIds } },
    ],
  };
};

/**
 * GET /api/admin/activity/scans
 */
export const getScanHistory = async (req, res) => {
  try {
    const { search = "" } = req.query;
    const assetScope = await getScopedAssetIds(req);
    const filter = buildScanScopeFilter(assetScope);

    const docs = await ScanLog.find(filter).sort({ scannedAt: -1 }).limit(300);

    let rows = docs.map((s) => ({
      _id: s._id,
      id: s.scanCode,
      tagId: s.tagCode,
      vehicleNo: s.vehicleNo,
      scanTime: formatDateTime(s.scannedAt),
      reason: s.reason,
      location: s.location || s.scannerCity || "—",
      device: s.device || "Mobile Browser",
      outcome: s.outcome || s.status,
    }));

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.vehicleNo.toLowerCase().includes(q) ||
          r.tagId.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q) ||
          r.location.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("getScanHistory error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch scan history",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/activity/scans/export
 */
export const exportScansCsv = async (req, res) => {
  try {
    const assetScope = await getScopedAssetIds(req);
    const filter = buildScanScopeFilter(assetScope);
    const docs = await ScanLog.find(filter).sort({ scannedAt: -1 });

    const rows = docs.map((s) => [
      s.scanCode,
      s.tagCode,
      s.vehicleNo,
      formatDateTime(s.scannedAt),
      s.reason,
      s.location || s.scannerCity,
      s.device,
      s.outcome,
    ]);

    return sendCsv(
      res,
      "scan_telemetry_logs.csv",
      ["Scan ID", "Tag ID", "Vehicle No", "Timestamp", "Reason", "Location", "Device", "Outcome"],
      rows
    );
  } catch (error) {
    console.error("exportScansCsv error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to export scan logs",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/activity/alerts
 */
export const getAlertsLog = async (req, res) => {
  try {
    const { search = "" } = req.query;
    const assetScope = await getScopedAssetIds(req);
    const filter =
      assetScope === null
        ? {}
        : {
            $or: [
              { tagCode: { $in: assetScope.tagCodes } },
              { customer_id: { $in: assetScope.customerIds } },
            ],
          };

    const docs = await AlertLog.find(filter).sort({ sentAt: -1 }).limit(300);

    let rows = docs.map((a) => ({
      _id: a._id,
      id: a.alertCode,
      tagId: a.tagCode,
      vehicleNo: a.vehicleNo,
      alertType: a.alertType,
      channel: a.channel,
      recipient: a.recipient,
      sentTime: formatDateTime(a.sentAt),
      deliveryStatus: a.deliveryStatus,
      ownerResponse: a.ownerResponse,
    }));

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.vehicleNo.toLowerCase().includes(q) ||
          r.tagId.toLowerCase().includes(q) ||
          r.alertType.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("getAlertsLog error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch alert logs",
      error: error.message,
    });
  }
};

/**
 * GET /api/admin/activity/calls
 */
export const getCallRecords = async (req, res) => {
  try {
    const { search = "" } = req.query;
    const assetScope = await getScopedAssetIds(req);
    const filter =
      assetScope === null
        ? {}
        : {
            $or: [
              { tagCode: { $in: assetScope.tagCodes } },
              { customer_id: { $in: assetScope.customerIds } },
            ],
          };

    const docs = await CallRecord.find(filter).sort({ callTime: -1 }).limit(300);

    let rows = docs.map((c) => ({
      _id: c._id,
      id: c.callCode,
      tagId: c.tagCode,
      vehicleNo: c.vehicleNo,
      virtualBridgeNumber: c.virtualBridgeNumber,
      callDuration: c.callDuration || `${c.durationSeconds} seconds`,
      callTime: formatDateTime(c.callTime),
      status: c.status,
      cost: `₹${Number(c.cost || 0).toFixed(2)}`,
    }));

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          r.vehicleNo.toLowerCase().includes(q) ||
          r.tagId.toLowerCase().includes(q)
      );
    }

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("getCallRecords error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch masked call records",
      error: error.message,
    });
  }
};
