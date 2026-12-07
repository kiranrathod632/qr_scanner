import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  X,
  Store,
  UserCog,
  Package,
  Share2
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function QrAssignView() {
  const { roleKey } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [allocations, setAllocations] = useState([]);
  const [partners, setPartners] = useState({ sellers: [], sellerAdmins: [] });
  const [nextAvailablePrefix, setNextAvailablePrefix] = useState('RT');
  const [nextAvailableSerial, setNextAvailableSerial] = useState(10001);
  const [availablePrefixes, setAvailablePrefixes] = useState([]);
  const [availableCount, setAvailableCount] = useState(0);
  const [stockSummary, setStockSummary] = useState({
    remainingCount: 0,
    assignedCount: 0,
    activeCount: 0
  });
  const [modalError, setModalError] = useState('');

  const [formAssigneeType, setFormAssigneeType] = useState('seller');
  const [formAssigneeId, setFormAssigneeId] = useState('');
  const [formPrefix, setFormPrefix] = useState('RT');
  const [formStartSerial, setFormStartSerial] = useState(10001);
  const [formQuantity, setFormQuantity] = useState(10);
  const [formPaymentStatus, setFormPaymentStatus] = useState('UNPAID');

  const fetchAllocations = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.qr.getAllocations();
      const data = res.data || {};
      setAllocations(data.allocations || []);
      setPartners(data.partners || { sellers: [], sellerAdmins: [] });
      setNextAvailablePrefix(data.nextAvailablePrefix || 'RT');
      setNextAvailableSerial(data.nextAvailableSerial || 10001);
      setAvailablePrefixes(data.availablePrefixes || []);
      setAvailableCount(data.availableCount ?? 0);
      setStockSummary({
        remainingCount: data.summary?.remainingCount ?? data.availableCount ?? 0,
        assignedCount: data.summary?.assignedCount ?? 0,
        activeCount: data.summary?.activeCount ?? 0
      });
    } catch (err) {
      setError(err.message || 'Failed to load allocations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllocations();
  }, [fetchAllocations]);

  const handleOpenAssign = () => {
    setModalError('');
    setFormAssigneeType('seller');
    const defaultList = partners.sellers || [];
    setFormAssigneeId(defaultList[0]?._id || '');
    setFormPrefix(nextAvailablePrefix || 'RT');
    setFormStartSerial(nextAvailableSerial);
    setFormQuantity(Math.min(10, availableCount || 10));
    setFormPaymentStatus('UNPAID');
    setModalOpen(true);
  };

  const handleTypeSwitch = (type) => {
    setFormAssigneeType(type);
    const list = type === 'seller' ? partners.sellers : partners.sellerAdmins;
    setFormAssigneeId(list[0]?._id || '');
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setModalError('');
    try {
      const res = await adminApi.qr.createAllocation({
        assigneeType: formAssigneeType,
        assigneeId: formAssigneeId,
        prefix: formPrefix,
        startSerial: Number(formStartSerial),
        quantity: Number(formQuantity),
        paymentStatus: formPaymentStatus
      });
      setSuccessMessage(res.message || 'Stock allocated successfully!');
      setModalOpen(false);
      await fetchAllocations();
      setTimeout(() => setSuccessMessage(''), 3500);
    } catch (err) {
      setModalError(err.message || 'Allocation failed');
      setError(err.message || 'Allocation failed');
    }
  };

  const filteredAllocations = allocations.filter(
    (a) =>
      a.assigneeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.tagRange.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const partnerOptions =
    formAssigneeType === 'seller' ? partners.sellers : partners.sellerAdmins;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>QR Operations</span>
            <span>/</span>
            <span>QR Assign</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            QR Stock Assignment & Allocation
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Transfer warehouse QR batches to Seller Admins (Distributors) or directly to Retail Sellers.
          </p>
        </div>

        <button onClick={handleOpenAssign} className="admin-btn-primary self-start sm:self-center">
          <Plus className="w-4 h-4" />
          <span>Assign New Batch</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-between text-xs font-grotesk font-bold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage('')}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Stock Summary Counts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="admin-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-grotesk">
              Stock Remaining
            </div>
            <div className="text-2xl font-black font-grotesk text-blue-600 dark:text-blue-400 mt-1">
              {Number(stockSummary.remainingCount || 0).toLocaleString('en-IN')} QRs
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {roleKey === 'seller_admin'
                ? 'In-hand stock available to assign'
                : 'Available in Main Warehouse'}
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="admin-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-grotesk">
              Assigned / Distributed
            </div>
            <div className="text-2xl font-black font-grotesk text-purple-600 dark:text-purple-400 mt-1">
              {Number(stockSummary.assignedCount || 0).toLocaleString('en-IN')} QRs
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {roleKey === 'seller_admin'
                ? 'Given to your retail sellers'
                : 'Total QRs given to partners'}
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-900/50 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Share2 className="w-5 h-5" />
          </div>
        </div>

        <div className="admin-card p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-grotesk">
              Active QRs
            </div>
            <div className="text-2xl font-black font-grotesk text-emerald-600 dark:text-emerald-400 mt-1">
              {Number(stockSummary.activeCount || 0).toLocaleString('en-IN')} QRs
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {roleKey === 'seller_admin'
                ? 'Activated across your network'
                : 'Activated & live QR stickers'}
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="admin-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search allocations, seller, range..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {allocations.length} Allocation Logs
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Allocation ID</th>
                <th className="py-3 px-3">Assigned Date</th>
                <th className="py-3 px-3">Recipient Partner</th>
                <th className="py-3 px-3">Manager & City</th>
                <th className="py-3 px-3">Partner Type</th>
                <th className="py-3 px-3">Allocated Tag Range</th>
                <th className="py-3 px-3 text-center">Quantity</th>
                <th className="py-3 px-3">Dispatch Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    Loading allocations...
                  </td>
                </tr>
              ) : filteredAllocations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    No stock allocations found.
                  </td>
                </tr>
              ) : (
                filteredAllocations.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                      {item.id}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-400">
                      {item.assignedDate}
                    </td>

                    <td className="py-3 px-3 font-bold font-grotesk text-slate-900 dark:text-white text-sm">
                      {item.assigneeName}
                    </td>

                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                      {item.manager} • {item.city}
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk ${
                          item.assigneeType === 'seller'
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                            : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                        }`}
                      >
                        {item.assigneeType === 'seller' ? <Store className="w-3 h-3" /> : <UserCog className="w-3 h-3" />}
                        <span>{item.assigneeType === 'seller' ? 'Seller Shop' : 'Distributor'}</span>
                      </span>
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                      {item.tagRange}
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                      {item.quantity} QRs
                    </td>

                    <td className="py-3 px-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                Allocate Warehouse QR Stock
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="p-4 sm:p-5 space-y-4">
              {modalError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {modalError}
                </div>
              )}

              <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300 font-medium">Assignable Stock Available:</span>
                <span className="font-mono font-bold text-blue-700 dark:text-blue-300">
                  {availableCount} QRs {availableCount > 0 ? `(from ${nextAvailablePrefix}-${nextAvailableSerial})` : '(Generate batch first)'}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Select Recipient Type
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleTypeSwitch('seller')}
                    className={`p-2.5 rounded-xl border text-xs font-bold font-grotesk flex items-center justify-center gap-2 transition ${
                      formAssigneeType === 'seller'
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                        : 'border-slate-200 dark:border-[#22293e] text-slate-600'
                    }`}
                  >
                    <Store className="w-4 h-4" />
                    <span>Retail Seller</span>
                  </button>
                  {roleKey !== 'seller_admin' && (
                    <button
                      type="button"
                      onClick={() => handleTypeSwitch('seller_admin')}
                      className={`p-2.5 rounded-xl border text-xs font-bold font-grotesk flex items-center justify-center gap-2 transition ${
                        formAssigneeType === 'seller_admin'
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                          : 'border-slate-200 dark:border-[#22293e] text-slate-600'
                      }`}
                    >
                      <UserCog className="w-4 h-4" />
                      <span>Distributor</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Choose Partner
                </label>
                <select
                  value={formAssigneeId}
                  onChange={(e) => setFormAssigneeId(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  required
                >
                  {partnerOptions.length === 0 ? (
                    <option value="">No partners available</option>
                  ) : (
                    partnerOptions.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.city})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Prefix
                  </label>
                  <input
                    type="text"
                    value={formPrefix}
                    onChange={(e) => setFormPrefix(e.target.value.toUpperCase())}
                    list="assign-prefix-options"
                    placeholder="MH / RT"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                  <datalist id="assign-prefix-options">
                    {availablePrefixes.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Start Serial
                  </label>
                  <input
                    type="number"
                    value={formStartSerial}
                    onChange={(e) => setFormStartSerial(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Quantity
                  </label>
                  <input
                    type="number"
                    value={formQuantity}
                    onChange={(e) => setFormQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-100 dark:bg-[#141824] border border-slate-200 dark:border-[#1e2436] flex items-center justify-between text-xs">
                <span className="text-slate-500">Allocated Range:</span>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  {formPrefix}-{formStartSerial} ➔ {formPrefix}-{formStartSerial + Number(formQuantity) - 1}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Payment Status on Allocation
                </label>
                <select
                  value={formPaymentStatus}
                  onChange={(e) => setFormPaymentStatus(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                >
                  <option value="UNPAID">Unpaid (Seller pays when QR is sold to customer)</option>
                  <option value="PAID">Paid Upfront (Ready for Activation)</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!formAssigneeId}
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk"
                >
                  Confirm Allocation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
