import React, { useState, useEffect } from 'react';
import { adminApi } from '../../services/api';

export default function AnalyticsView() {
  const [metrics, setMetrics] = useState({
    avgResponseTime: '2.4 Mins',
    callConnectionSuccess: '100%',
    scanRate: '0.0 Scans / Month',
    privacyProtectionRate: '100%'
  });
  const [reasonBreakdown, setReasonBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi.reports
      .analytics()
      .then((res) => {
        if (res.data) {
          setMetrics(res.data.metrics || metrics);
          setReasonBreakdown(res.data.reasonBreakdown || []);
        }
      })
      .catch((err) => setError(err.message || 'Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Reports & Analytics</span>
            <span>/</span>
            <span>Performance & Analytics</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Platform Health & Scan Telemetry
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Key operational metrics: QR scan conversion rates, caller responsiveness, and incident heatmaps.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="admin-card p-4.5">
          <span className="text-[10px] font-bold font-grotesk text-slate-400 uppercase tracking-wider">
            Average Owner Response Time
          </span>
          <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white mt-1">
            {loading ? '—' : metrics.avgResponseTime}
          </div>
          <span className="text-[11px] text-emerald-600 mt-0.5 block">From scan to car moved</span>
        </div>

        <div className="admin-card p-4.5">
          <span className="text-[10px] font-bold font-grotesk text-slate-400 uppercase tracking-wider">
            Call Connection Success
          </span>
          <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white mt-1">
            {loading ? '—' : metrics.callConnectionSuccess}
          </div>
          <span className="text-[11px] text-emerald-600 mt-0.5 block">VoIP bridge answered</span>
        </div>

        <div className="admin-card p-4.5">
          <span className="text-[10px] font-bold font-grotesk text-slate-400 uppercase tracking-wider">
            Sticker Scan Rate
          </span>
          <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white mt-1">
            {loading ? '—' : metrics.scanRate}
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Per active vehicle</span>
        </div>

        <div className="admin-card p-4.5">
          <span className="text-[10px] font-bold font-grotesk text-slate-400 uppercase tracking-wider">
            Privacy Protection Rate
          </span>
          <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white mt-1">
            {loading ? '—' : metrics.privacyProtectionRate}
          </div>
          <span className="text-[11px] text-emerald-600 mt-0.5 block">Zero real numbers exposed</span>
        </div>
      </div>

      <div className="admin-card p-5 space-y-4">
        <div className="border-b border-slate-200 dark:border-[#1e2436] pb-3">
          <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
            Primary Scanner Intent Distribution
          </h3>
          <p className="text-xs text-slate-500">Why passersby and security staff scan RideTag QR stickers</p>
        </div>

        <div className="space-y-4">
          {reasonBreakdown.map((r, i) => (
            <div key={i} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200 font-grotesk">
                  {r.reason}
                </span>
                <span className="font-mono text-slate-500">
                  {r.count} ({r.percentage}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-[#1a2030] overflow-hidden">
                <div className={`h-full rounded-full ${r.color}`} style={{ width: `${r.percentage}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
