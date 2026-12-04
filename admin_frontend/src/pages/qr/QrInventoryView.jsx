import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Download,
  CheckCircle2,
  Lock,
  X,
  Eye,
  ArrowLeft,
  Ban,
  ShieldCheck
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function QrInventoryView() {
  const { roleKey } = useAuth();
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [sellerSummaries, setSellerSummaries] = useState([]);
  const [tabCounts, setTabCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const isSeller = roleKey === 'seller';
  const canActivate = !['seller', 'customer'].includes(roleKey);

  const fetchInventory = useCallback(async () => {
    try {
      setError('');
      const params = {
        status: statusFilter,
        search: searchTerm
      };
      if (selectedPartner?.partnerId) {
        params.partnerId = selectedPartner.partnerId;
      }
      const res = await adminApi.qr.getInventory(params);
      setInventory(res.data || []);
      setSellerSummaries(res.sellerSummaries || []);
      setTabCounts(res.tabCounts || {});
    } catch (err) {
      setError(err.message || 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchTerm, selectedPartner]);

  useEffect(() => {
    const timer = setTimeout(fetchInventory, 200);
    return () => clearTimeout(timer);
  }, [fetchInventory]);

  const handleTabChange = (tabKey) => {
    setStatusFilter(tabKey);
    setSelectedPartner(null);
  };

  const handleMarkPaid = async (item) => {
    setError('');
    try {
      const res = await adminApi.qr.updateTagPayment(item._id, {
        paymentStatus: 'PAID',
        paidAmount: item.paidAmount || 99
      });
      setSuccessMsg(res.message || `Marked ${item.tagId} as PAID`);
      await fetchInventory();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to mark tag as paid');
    }
  };

  const handleActivate = async (item) => {
    setError('');
    try {
      const res = await adminApi.qr.activateTag(item._id);
      setSuccessMsg(res.message || `Activated ${item.tagId}`);
      await fetchInventory();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to activate tag');
    }
  };

  const handleBlockUnblock = async (item) => {
    setError('');
    try {
      const nextStatus = item.isBlocked || item.status === 'Blocked' ? 'unblock' : 'blocked';
      const res = await adminApi.qr.updateTagStatus(item._id, nextStatus);
      setSuccessMsg(res.message || `${nextStatus === 'blocked' ? 'Blocked' : 'Unblocked'} ${item.tagId}`);
      await fetchInventory();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to update tag block status');
    }
  };

  const paidReadyIds = inventory
    .filter((i) => i.isPaid && !i.isActivated && !i.isBlocked)
    .map((i) => i._id);

  const handleActivateAllPaid = async () => {
    if (paidReadyIds.length === 0) return;
    setError('');
    setBulkBusy(true);
    try {
      const res = await adminApi.qr.bulkActivateTags(paidReadyIds);
      setSuccessMsg(res.message || `Activated ${paidReadyIds.length} PAID QR tag(s)`);
      await fetchInventory();
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to activate paid tags');
    } finally {
      setBulkBusy(false);
    }
  };

  const showSellerSummaryView = !isSeller && statusFilter === 'seller' && !selectedPartner;
  const activePartnerInfo = selectedPartner
    ? sellerSummaries.find((s) => s.partnerId === selectedPartner.partnerId) || selectedPartner
    : null;

  const adminTabs = [
    { key: 'all', label: 'All Tags', count: tabCounts.all },
    { key: 'warehouse', label: 'Warehouse Stock', count: tabCounts.warehouse },
    { key: 'activated', label: 'Active', count: tabCounts.activated },
    { key: 'paid_unactivated', label: 'Paid (Activate)', count: tabCounts.paid_unactivated },
    { key: 'blocked', label: 'Blocked', count: tabCounts.blocked }
  ];

  const sellerTabs = [
    { key: 'all', label: 'All My QRs', count: tabCounts.all },
    { key: 'activated', label: 'Active', count: tabCounts.activated },
    { key: 'deactive', label: 'Deactive', count: tabCounts.deactive },
    { key: 'blocked', label: 'Blocked', count: tabCounts.blocked }
  ];

  const activeTabs = isSeller ? sellerTabs : adminTabs;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>QR Operations</span>
            <span>/</span>
            <span>QR Inventory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            QR Tag Lifecycle Inventory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isSeller
              ? 'View your assigned QR stickers, payment states, and active status.'
              : 'Track all warehouse & partner QR tags, approve PAID activations individually or via Select All, and block/unblock tags.'}
          </p>
        </div>

        {!isSeller && (
          <button
            onClick={() => adminApi.qr.exportInventoryCsv()}
            className="admin-btn-secondary self-start sm:self-center"
          >
            <Download className="w-4 h-4" />
            <span>Export Inventory CSV</span>
          </button>
        )}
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
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-[#161c2b] rounded-xl border border-slate-200 dark:border-[#22293e] text-xs font-bold font-grotesk">
            {activeTabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => handleTabChange(tab.key)}
                className={`px-3 py-1.5 rounded-lg transition inline-flex items-center gap-1.5 ${
                  statusFilter === tab.key
                    ? 'bg-white dark:bg-[#20273c] text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="px-1.5 py-0.2 rounded-md text-[10px] font-mono bg-slate-200/70 dark:bg-[#121622] text-slate-600 dark:text-slate-300">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-end">
            {!showSellerSummaryView && canActivate && paidReadyIds.length > 0 && (
              <button
                onClick={handleActivateAllPaid}
                disabled={bulkBusy}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold font-grotesk disabled:opacity-50 transition shrink-0"
              >
                {bulkBusy ? 'Activating...' : `Activate All Paid (${paidReadyIds.length})`}
              </button>
            )}

            <div className="relative w-full xl:w-72">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  showSellerSummaryView
                    ? 'Search seller / distributor name, city...'
                    : 'Search tag ID, seller, vehicle, owner...'
                }
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
            </div>
          </div>
        </div>

        {/* Partner drill-down banner inside "With Sellers" */}
        {selectedPartner && (
          <div className="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setSelectedPartner(null)}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#151926] border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-bold inline-flex items-center gap-1 hover:bg-blue-50"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Partners</span>
              </button>
              <div>
                <span className="font-bold text-slate-900 dark:text-white">
                  {activePartnerInfo.partnerName}
                </span>
                <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white dark:bg-[#151926] border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300">
                  {activePartnerInfo.roleLabel}
                </span>
                <span className="ml-2 text-slate-500 font-mono">
                  {activePartnerInfo.totalQty} QRs • {activePartnerInfo.paidCount} Paid / {activePartnerInfo.unpaidCount} Unpaid • {activePartnerInfo.activeCount} Active
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Grouped Seller / Seller Admin Summary Table for "With Sellers" tab */}
        {showSellerSummaryView ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-3">Seller / Seller Admin</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3 text-center">Assigned Qty</th>
                  <th className="py-3 px-3">QR Range</th>
                  <th className="py-3 px-3">Active / Deactive</th>
                  <th className="py-3 px-3">Payment Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Loading partner QR allocations...
                    </td>
                  </tr>
                ) : sellerSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      No QRs currently assigned to any Seller or Seller Admin.
                    </td>
                  </tr>
                ) : (
                  sellerSummaries.map((s) => (
                    <tr
                      key={s.partnerId}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition"
                    >
                      <td className="py-3 px-3">
                        <div className="font-bold font-grotesk text-slate-900 dark:text-white text-sm">
                          {s.partnerName}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {s.city} • {s.phone}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk border ${
                            s.roleKey === 'seller_admin'
                              ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800'
                              : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800'
                          }`}
                        >
                          {s.roleLabel}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                        {s.totalQty} QRs
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {s.tagRange}
                      </td>

                      <td className="py-3 px-3">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {s.activeCount} Active
                        </span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span className="font-bold text-rose-600 dark:text-rose-400">
                          {s.deactiveCount} Deactive
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk border ${
                            s.paymentStatus === 'Paid'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                              : s.paymentStatus === 'Partial'
                              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                          }`}
                        >
                          {s.paymentStatus}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                          {s.paidCount} Paid / {s.unpaidCount} Unpaid
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => setSelectedPartner(s)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold font-grotesk inline-flex items-center gap-1.5 shadow-2xs transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Manage ({s.totalQty})</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-3">Tag Code</th>
                  {!isSeller && <th className="py-3 px-3">Current Location / Seller</th>}
                  {isSeller ? (
                    <>
                      <th className="py-3 px-3">Owner Name</th>
                      <th className="py-3 px-3">Linked Vehicle</th>
                      <th className="py-3 px-3">Payment Status</th>
                      <th className="py-3 px-3">QR Status</th>
                      <th className="py-3 px-3">Date / Activation</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </>
                  ) : (
                    <>
                      <th className="py-3 px-3">Linked Vehicle</th>
                      <th className="py-3 px-3">Owner Name</th>
                      <th className="py-3 px-3">Payment Status</th>
                      <th className="py-3 px-3">QR Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Loading inventory...
                    </td>
                  </tr>
                ) : inventory.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      No QR tags matching filter.
                    </td>
                  </tr>
                ) : (
                  inventory.map((item) => {
                    const isActive =
                      item.isActivated ||
                      item.activeStatus === 'Active' ||
                      item.status === 'Activated';
                    const isBlocked = item.isBlocked || item.status === 'Blocked';

                    return (
                      <tr
                        key={item.tagId}
                        className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group"
                      >
                        <td className="py-3 px-3">
                          <span className="font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900/40">
                            {item.tagId}
                          </span>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                            Batch: {item.batch}
                          </div>
                        </td>

                        {!isSeller && (
                          <td className="py-3 px-3">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {item.assignedTo}
                            </div>
                            {item.hasAssignee && item.assignedToRole && (
                              <div className="text-[10px] text-slate-400">{item.assignedToRole}</div>
                            )}
                          </td>
                        )}

                        {isSeller ? (
                          <>
                            <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">
                              {item.ownerName}
                            </td>

                            <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                              {item.linkedVehicle}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                              {item.linkedVehicle}
                            </td>

                            <td className="py-3 px-3 font-medium text-slate-600 dark:text-slate-400">
                              {item.ownerName}
                            </td>
                          </>
                        )}

                        <td className="py-3 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk ${
                              item.isPaid
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                            }`}
                          >
                            {item.paymentStatus || (item.isPaid ? 'PAID' : 'UNPAID')}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk ${
                              isBlocked
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                                : isActive
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                            }`}
                          >
                            {isBlocked ? 'Blocked' : isActive ? 'Active' : 'Deactive'}
                          </span>
                        </td>

                        {isSeller && (
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                            {item.activationDate !== '—' ? (
                              <div>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                  {item.activationDate}
                                </span>
                                <div className="text-[10px] text-slate-400">Activated</div>
                              </div>
                            ) : (
                              <div>
                                <span>{item.assignedDate || '—'}</span>
                                <div className="text-[10px] text-slate-400">Assigned</div>
                              </div>
                            )}
                          </td>
                        )}
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!isActive && !isBlocked && canActivate && (
                              item.isPaid ? (
                                <button
                                  onClick={() => handleActivate(item)}
                                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold font-grotesk transition"
                                >
                                  Activate
                                </button>
                              ) : (
                                <span
                                  title="Payment must be PAID before activation"
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#1a2030] text-slate-400 text-[10px] font-semibold"
                                >                       
                                </span>
                              )
                            )}

                            {!isSeller && canActivate && (
                              <button
                                onClick={() => handleBlockUnblock(item)}
                                title={isBlocked ? 'Unblock QR Tag' : 'Block QR Tag'}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold font-grotesk inline-flex items-center gap-1 border transition ${
                                  isBlocked
                                    ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
                                    : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
                                }`}
                              >
                                {isBlocked ? (
                                  <>
                                    <ShieldCheck className="w-3 h-3" />
                                    <span>Unblock</span>
                                  </>
                                ) : (
                                  <>
                                    <Ban className="w-3 h-3" />
                                    <span>Block</span>
                                  </>
                                )}
                              </button>
                            )}

                            {isSeller && item.isPaid && (
                              <span className="text-[11px] font-semibold text-slate-400">
                                {isBlocked ? 'Blocked' : isActive ? 'Activated' : 'Awaiting Activation'}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
