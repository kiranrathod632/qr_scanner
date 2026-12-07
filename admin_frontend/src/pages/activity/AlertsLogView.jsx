import React, { useState, useEffect, useCallback } from 'react';
import { Search } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function AlertsLogView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAlerts = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.activity.listAlerts({ search: searchTerm });
      setAlerts(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load alerts log');
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(fetchAlerts, 200);
    return () => clearTimeout(timer);
  }, [fetchAlerts]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Scans & Alerts</span>
            <span>/</span>
            <span>Alerts Log</span>
          </div>
          
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Notification Alerts Log
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Audit history of automated WhatsApp, SMS, and emergency broadcast messages dispatched to owners.
          </p>
        </div>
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
              placeholder="Search by vehicle no, alert type..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {alerts.length} Dispatched Alerts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Alert ID</th>
                <th className="py-3 px-3">Tag ID</th>
                <th className="py-3 px-3">Vehicle No</th>
                <th className="py-3 px-3">Alert Category</th>
                <th className="py-3 px-3">Gateway Channel</th>
                <th className="py-3 px-3">Recipient Owner</th>
                <th className="py-3 px-3">Timestamp</th>
                <th className="py-3 px-3">Delivery Status</th>
                <th className="py-3 px-3">Owner Response</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    Loading alerts log...
                  </td>
                </tr>
              ) : alerts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    No alert logs found.
                  </td>
                </tr>
              ) : (
                alerts.map((a) => (
                  <tr key={a._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {a.id}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {a.tagId}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                      {a.vehicleNo}
                    </td>

                    <td className="py-3 px-3 font-bold font-grotesk text-blue-600 dark:text-blue-400">
                      {a.alertType}
                    </td>

                    <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">{a.channel}</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{a.recipient}</td>
                    <td className="py-3 px-3 font-mono text-slate-500">{a.sentTime}</td>

                    <td className="py-3 px-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        {a.deliveryStatus}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300 font-medium">
                      {a.ownerResponse}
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
