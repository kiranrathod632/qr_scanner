import React, { useState, useEffect } from 'react';
import { Download } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function SalesReportsView() {
  const [summary, setSummary] = useState({
    currentMonthRevenue: '₹0',
    growthText: '+0.0% vs last month',
    tagsSold: 0,
    avgRate: '₹299',
    activeSellers: 0
  });
  const [monthlySales, setMonthlySales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi.reports
      .sales()
      .then((res) => {
        if (res.data) {
          setSummary(res.data.summary || summary);
          setMonthlySales(res.data.monthlySales || []);
        }
      })
      .catch((err) => setError(err.message || 'Failed to load sales reports'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Reports & Analytics</span>
            <span>/</span>
            <span>Sales Reports</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Revenue & Sales Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Monthly gross merchandise value, tag sales volume, and retail partner revenue distribution.
          </p>
        </div>

        <button
          onClick={() => adminApi.reports.exportSalesCsv()}
          className="admin-btn-secondary self-start sm:self-center"
        >
          <Download className="w-4 h-4" />
          <span>Export Sales CSV</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="admin-card p-5">
          <div className="text-xs font-bold font-grotesk text-slate-400 uppercase tracking-wider mb-1">
            Current Month Gross Revenue
          </div>
          <div className="text-3xl font-black font-grotesk text-slate-900 dark:text-white">
            {loading ? '—' : summary.currentMonthRevenue}
          </div>
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-1 inline-block">
            {summary.growthText}
          </span>
        </div>

        <div className="admin-card p-5">
          <div className="text-xs font-bold font-grotesk text-slate-400 uppercase tracking-wider mb-1">
            Tags Sold & Activated
          </div>
          <div className="text-3xl font-black font-grotesk text-slate-900 dark:text-white">
            {loading ? '—' : `${summary.tagsSold} QRs`}
          </div>
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-1 inline-block">
            Current billing cycle
          </span>
        </div>

        <div className="admin-card p-5">
          <div className="text-xs font-bold font-grotesk text-slate-400 uppercase tracking-wider mb-1">
            Average Realized Value
          </div>
          <div className="text-3xl font-black font-grotesk text-slate-900 dark:text-white">
            {loading ? '—' : `${summary.avgRate} / Tag`}
          </div>
          <span className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-1 inline-block">
            Across {summary.activeSellers} active shops
          </span>
        </div>
      </div>

      <div className="admin-card p-4 space-y-4">
        <div className="border-b border-slate-200 dark:border-[#1e2436] pb-3">
          <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
            Monthly Performance Breakdown
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Billing Cycle / Month</th>
                <th className="py-3 px-3 text-center">QR Tags Sold</th>
                <th className="py-3 px-3">Gross Revenue</th>
                <th className="py-3 px-3 text-center">Active Retailers</th>
                <th className="py-3 px-3">Average Tag Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Loading sales report...
                  </td>
                </tr>
              ) : monthlySales.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No monthly sales data recorded yet.
                  </td>
                </tr>
              ) : (
                monthlySales.map((m, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-bold font-grotesk text-slate-900 dark:text-white text-sm">
                      {m.month}
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                      {m.tagsSold} QRs
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                      {m.revenue}
                    </td>

                    <td className="py-3 px-3 text-center font-mono text-slate-700 dark:text-slate-300">
                      {m.activeSellers} Shops
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">
                      {m.avgRate}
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
