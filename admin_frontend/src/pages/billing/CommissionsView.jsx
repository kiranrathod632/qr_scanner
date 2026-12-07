import React, { useState, useEffect, useCallback } from 'react';
import { Search, CheckCircle2, X } from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function CommissionsView() {
  const { roleKey } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [payoutModal, setPayoutModal] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [ratePerTag, setRatePerTag] = useState(30);
  const [commissions, setCommissions] = useState([]);

  const fetchCommissions = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.billing.listCommissions();
      setRatePerTag(res.data?.ratePerTag || 30);
      setCommissions(res.data?.commissions || []);
    } catch (err) {
      setError(err.message || 'Failed to load commissions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCommissions();
  }, [fetchCommissions]);

  const handleProcessPayout = async (item) => {
    try {
      setError('');
      const res = await adminApi.billing.processPayout({
        seller_id: item.seller_id,
        amount: item.pendingBalance,
        upiId: item.upiId
      });
      setPayoutModal(null);
      setSuccessMsg(res.message || `Processed ₹${item.pendingBalance} payout to ${item.sellerName}`);
      await fetchCommissions();
      setTimeout(() => setSuccessMsg(''), 3500);
    } catch (err) {
      setError(err.message || 'Payout failed');
    }
  };

  const filteredCommissions = commissions.filter(
    (c) =>
      c.sellerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.city.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const canPayout = ['super_admin', 'finance'].includes(roleKey);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Orders & Billing</span>
            <span>/</span>
            <span>Commissions</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Seller Commission & Payouts Ledger
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Automated affiliate revenue share tracking: Fixed ₹{ratePerTag} incentive per customer tag activated.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-between text-xs font-grotesk font-bold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg('')}>
            <X className="w-4 h-4" />
          </button>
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
              placeholder="Search partner by shop name, city..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {commissions.length} Partners on Payout Ledger
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Seller Partner</th>
                <th className="py-3 px-3">UPI ID</th>
                <th className="py-3 px-3 text-center">Tags Sold</th>
                <th className="py-3 px-3 text-center">Commission Rate</th>
                <th className="py-3 px-3">Total Earned</th>
                <th className="py-3 px-3">Settled / Paid</th>
                <th className="py-3 px-3">Pending Balance</th>
                <th className="py-3 px-3 text-right">Settlement Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    Loading commissions...
                  </td>
                </tr>
              ) : filteredCommissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    No commission records found.
                  </td>
                </tr>
              ) : (
                filteredCommissions.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-bold font-grotesk text-slate-900 dark:text-white text-sm">
                      {c.sellerName}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {c.upiId}
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                      {c.totalSoldTags} Tags
                    </td>

                    <td className="py-3 px-3 text-center font-mono text-slate-600 dark:text-slate-300">
                      {c.ratePerTag} / tag
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                      {c.totalEarned}
                    </td>

                    <td className="py-3 px-3 font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                      {c.paidAmount}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                      ₹{Number(c.pendingBalance || 0).toLocaleString('en-IN')}
                    </td>

                    <td className="py-3 px-3 text-right">
                      {c.pendingBalance > 0 ? (
                        canPayout ? (
                          <button
                            onClick={() => setPayoutModal(c)}
                            className="admin-btn-primary text-xs py-1 px-3 font-grotesk"
                          >
                            Payout ₹{c.pendingBalance}
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                            Pending Payout
                          </span>
                        )
                      ) : (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-grotesk">
                          Settled ✓
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {payoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-sm max-h-[90vh] overflow-y-auto shadow-2xl p-5 space-y-4">
            <h3 className="text-base font-bold font-grotesk text-slate-900 dark:text-white">
              Confirm Instant Payout
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Disburse <strong>₹{payoutModal.pendingBalance}</strong> to <strong>{payoutModal.sellerName}</strong> at UPI VPA: <code className="font-mono text-blue-600 font-bold">{payoutModal.upiId}</code>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setPayoutModal(null)}
                className="admin-btn-secondary text-xs py-1.5 px-3"
              >
                Cancel
              </button>
              <button
                onClick={() => handleProcessPayout(payoutModal)}
                className="admin-btn-primary text-xs py-1.5 px-4 font-bold font-grotesk"
              >
                Send Payout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
