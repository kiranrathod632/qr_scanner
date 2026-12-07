import React, { useState, useEffect, useCallback } from 'react';
import { Search } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function CallRecordsView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchCalls = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.activity.listCalls({ search: searchTerm });
      setCalls(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load masked call records');
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(fetchCalls, 200);
    return () => clearTimeout(timer);
  }, [fetchCalls]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Scans & Alerts</span>
            <span>/</span>
            <span>Masked Call Logs</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Privacy Masked Call Records
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Live VoIP & virtual telephony bridge logs connecting scanners with vehicle owners without sharing mobile numbers.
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
              placeholder="Search by vehicle number, tag ID..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {calls.length} Call Logs
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Call ID</th>
                <th className="py-3 px-3">Tag ID</th>
                <th className="py-3 px-3">Vehicle No</th>
                <th className="py-3 px-3">Virtual Bridge Dial-in</th>
                <th className="py-3 px-3">Duration</th>
                <th className="py-3 px-3">Timestamp</th>
                <th className="py-3 px-3">Telephony Cost</th>
                <th className="py-3 px-3">Call Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    Loading call records...
                  </td>
                </tr>
              ) : calls.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    No call records found.
                  </td>
                </tr>
              ) : (
                calls.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {c.id}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {c.tagId}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                      {c.vehicleNo}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">
                      {c.virtualBridgeNumber}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                      {c.callDuration}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-500">{c.callTime}</td>
                    <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">{c.cost}</td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk ${
                          c.status === 'Connected'
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                        }`}
                      >
                        {c.status}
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
