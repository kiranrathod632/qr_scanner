import React, { useState, useEffect, useCallback } from 'react';
import { Search, Download } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function ScanHistoryView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchScans = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.activity.listScans({ search: searchTerm });
      setScans(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load scan telemetry');
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(fetchScans, 200);
    return () => clearTimeout(timer);
  }, [fetchScans]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Scans & Alerts</span>
            <span>/</span>
            <span>Scan History</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Live QR Scan Telemetry
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time feed of passersby scanning vehicle stickers, geolocations, and resulting alert delivery.
          </p>
        </div>

        <button
          onClick={() => adminApi.activity.exportScansCsv()}
          className="admin-btn-secondary self-start sm:self-center"
        >
          <Download className="w-4 h-4" />
          <span>Export Logs</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="admin-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by vehicle no, reason, location..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {scans.length} Recent Scans
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Vehicle No</th>
                <th className="py-3 px-3">Tag ID</th>
                <th className="py-3 px-3">Scan Timestamp</th>
                <th className="py-3 px-3">Alert Reason Triggered</th>
                <th className="py-3 px-3">Location & Coordinates</th>
                <th className="py-3 px-3">Scanner Device</th>
                <th className="py-3 px-3">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Loading scan telemetry...
                  </td>
                </tr>
              ) : scans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No scan logs found.
                  </td>
                </tr>
              ) : (
                scans.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                      {s.vehicleNo}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {s.tagId}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-500">{s.scanTime}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200">{s.reason}</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{s.location}</td>
                    <td className="py-3 px-3 text-slate-400">{s.device}</td>

                    <td className="py-3 px-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        {s.outcome}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
