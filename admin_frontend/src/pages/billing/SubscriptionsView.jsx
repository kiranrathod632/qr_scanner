import React, { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function SubscriptionsView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi.billing
      .listSubscriptions()
      .then((res) => setSubscriptions(res.data || []))
      .catch((err) => setError(err.message || 'Failed to load subscriptions'))
      .finally(() => setLoading(false));
  }, []);

  const filteredSubs = subscriptions.filter(
    (s) =>
      s.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.vehicleNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.planName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Orders & Billing</span>
            <span>/</span>
            <span>Subscriptions</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Customer Subscription Plans
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time ledger of vehicle protection plan memberships, recurring renewals, and expiry alerts.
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
              placeholder="Search customer, vehicle no, plan..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {subscriptions.length} Active Memberships
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Subscription ID</th>
                <th className="py-3 px-3">Owner Name</th>
                <th className="py-3 px-3">Phone</th>
                <th className="py-3 px-3">Vehicle Details</th>
                <th className="py-3 px-3">Plan Tier</th>
                <th className="py-3 px-3">Amount</th>
                <th className="py-3 px-3">Renewal Date</th>
                <th className="py-3 px-3">Auto-Renew</th>
                <th className="py-3 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    Loading subscriptions...
                  </td>
                </tr>
              ) : filteredSubs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-slate-400">
                    No subscriptions found.
                  </td>
                </tr>
              ) : (
                filteredSubs.map((sub) => (
                  <tr key={sub._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {sub.id}
                    </td>

                    <td className="py-3 px-3 font-bold font-grotesk text-slate-900 dark:text-white text-sm">
                      {sub.customerName}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {sub.phone}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                      {sub.vehicleNo}
                    </td>

                    <td className="py-3 px-3 font-medium text-blue-600 dark:text-blue-400">{sub.planName}</td>
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">{sub.amount}</td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">{sub.expiryDate}</td>

                    <td className="py-3 px-3">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {sub.autoRenew ? 'Enabled (UPI)' : 'Manual'}
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk ${
                          sub.status === 'Active'
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                        }`}
                      >
                        {sub.status}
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
