import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  X,
  Check,
  XCircle,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function SellerOrdersView() {
  const { roleKey } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [approveModalOrder, setApproveModalOrder] = useState(null);
  const [rejectModalOrder, setRejectModalOrder] = useState(null);

  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState([]);
  const [partners, setPartners] = useState([]);
  const [canApprove, setCanApprove] = useState(false);
  const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
  const [stockInfo, setStockInfo] = useState({
    availableCount: 0,
    nextAvailablePrefix: 'RT',
    nextAvailableSerial: 10001,
    availablePrefixes: []
  });

  // Create order request state
  const [formPartnerId, setFormPartnerId] = useState('');
  const [formQuantity, setFormQuantity] = useState(10);
  const [formAmount, setFormAmount] = useState('₹990');
  const [formPaymentMode, setFormPaymentMode] = useState('Razorpay UPI');

  // Approve modal state
  const [approvePartnerId, setApprovePartnerId] = useState('');
  const [approvePrefix, setApprovePrefix] = useState('');
  const [approveStartSerial, setApproveStartSerial] = useState('');
  const [approveMarkPaid, setApproveMarkPaid] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const fetchOrders = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.billing.listOrders();
      const data = res.data || {};
      setOrders(data.orders || []);
      const partnerList = data.partners || [];
      setPartners(partnerList);
      setCanApprove(Boolean(data.canApprove));
      setPendingApprovalCount(Number(data.pendingApprovalCount || 0));
      if (data.stockInfo) {
        setStockInfo(data.stockInfo);
      }
      if (partnerList.length > 0) {
        setFormPartnerId((prev) => prev || partnerList[0]._id);
      }
    } catch (err) {
      setError(err.message || 'Failed to load seller orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const selectedPartner = partners.find((p) => p._id === formPartnerId);
      const res = await adminApi.billing.createOrder({
        seller_id: formPartnerId || undefined,
        sellerName: selectedPartner?.name,
        quantity: Number(formQuantity),
        totalAmount: formAmount,
        paymentMode: formPaymentMode
      });
      setSuccessMessage(res.message || 'Order request submitted for admin approval!');
      setModalOpen(false);
      await fetchOrders();
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to create order request');
    } finally {
      setSubmitting(false);
    }
  };

  const openApproveModal = (order) => {
    setError('');
    setApproveModalOrder(order);
    setApprovePartnerId(order.seller_id || partners[0]?._id || '');
    setApprovePrefix(stockInfo.nextAvailablePrefix || '');
    setApproveStartSerial('');
    setApproveMarkPaid(false);
  };

  const handleApproveSubmit = async (e) => {
    e.preventDefault();
    if (!approveModalOrder) return;
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        ...(approvePartnerId ? { seller_id: approvePartnerId } : {}),
        prefix: approvePrefix.trim() || undefined,
        ...(approveStartSerial !== '' ? { startSerial: Number(approveStartSerial) } : {}),
        markTagsPaid: approveMarkPaid
      };
      const res = await adminApi.billing.approveOrder(approveModalOrder._id, payload);
      setSuccessMessage(res.message || 'Order approved and QRs assigned!');
      setApproveModalOrder(null);
      await fetchOrders();
      setTimeout(() => setSuccessMessage(''), 4500);
    } catch (err) {
      setError(err.message || 'Failed to approve order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectModalOrder) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await adminApi.billing.rejectOrder(rejectModalOrder._id, {
        reason: rejectReason.trim() || 'Rejected by Admin'
      });
      setSuccessMessage(res.message || 'Order rejected');
      setRejectModalOrder(null);
      setRejectReason('');
      await fetchOrders();
      setTimeout(() => setSuccessMessage(''), 3500);
    } catch (err) {
      setError(err.message || 'Failed to reject order');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredOrders = orders.filter(
    (o) =>
      o.sellerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (o.tagRange || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const isPartnerRequester = ['seller', 'seller_admin'].includes(roleKey);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Orders & Billing</span>
            <span>/</span>
            <span>Seller Orders</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Seller Stock Purchase Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {isPartnerRequester
              ? 'Place a QR stock order request. Super Admin / Admin will review and approve it before QRs are assigned to your account.'
              : 'Review bulk QR stock requests placed by Sellers and Seller Admins. Approve orders to assign QR tags.'}
          </p>
        </div>

        <button onClick={() => setModalOpen(true)} className="admin-btn-primary self-start sm:self-center">
          <Plus className="w-4 h-4" />
          <span>{isPartnerRequester ? 'Request QR Stock' : 'New Stock Order'}</span>
        </button>
      </div>

      {canApprove && pendingApprovalCount > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs font-grotesk font-bold">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              {pendingApprovalCount} pending stock order request{pendingApprovalCount > 1 ? 's' : ''} awaiting Super Admin / Admin approval before QR release.
            </span>
          </div>
          <span className="font-mono text-[11px] bg-white/80 dark:bg-[#151926] px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800">
            Warehouse Stock: {stockInfo.availableCount} QRs ({stockInfo.nextAvailablePrefix}-{stockInfo.nextAvailableSerial}+)
          </span>
        </div>
      )}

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

      <div className="admin-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search order ID, seller name, range..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {orders.length} Stock Orders
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Order ID & Date</th>
                <th className="py-3 px-3">Seller / Partner</th>
                <th className="py-3 px-3">Pack & QR Range</th>
                <th className="py-3 px-3 text-center">Qty</th>
                <th className="py-3 px-3">Amount & Pay</th>
                <th className="py-3 px-3">Approval Status</th>
                {canApprove && <th className="py-3 px-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={canApprove ? 7 : 6} className="py-6 text-center text-slate-400">
                    Loading orders...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={canApprove ? 7 : 6} className="py-6 text-center text-slate-400">
                    No stock orders found.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((o) => {
                  const approval = o.approvalStatus || 'Approved';
                  return (
                    <tr key={o._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{o.id}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{o.orderDate}</div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-bold font-grotesk text-slate-800 dark:text-slate-200 text-sm">
                          {o.sellerName}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {o.city}
                          {o.requesterRole ? ` • ${o.requesterRole.replace('_', ' ')}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-700 dark:text-slate-300">{o.packType}</div>
                        {o.tagRange ? (
                          <div className="text-[10px] font-mono font-bold text-blue-600 dark:text-blue-400 mt-0.5">
                            QRs: {o.tagRange}
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-400 mt-0.5">{o.dispatchStatus}</div>
                        )}
                      </td>

                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                        {o.quantity} QRs
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">
                          {o.totalAmount}
                        </div>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk ${
                            o.paymentStatus === 'Paid'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          {o.paymentStatus}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk border ${
                            approval === 'Approved'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                              : approval === 'Rejected'
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          {approval}
                        </span>
                        {o.rejectedReason && (
                          <div className="text-[10px] text-rose-500 mt-0.5">{o.rejectedReason}</div>
                        )}
                      </td>

                      {canApprove && (
                        <td className="py-3 px-3 text-right">
                          {approval === 'Pending Approval' ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => openApproveModal(o)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 shadow-xs transition"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve & Assign</span>
                              </button>
                              <button
                                onClick={() => {
                                  setRejectModalOrder(o);
                                  setRejectReason('');
                                }}
                                className="px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-bold text-[11px] inline-flex items-center gap-1 transition"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-mono">
                              {approval === 'Approved' ? o.approvedAt || 'Assigned' : 'Closed'}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Stock Order Request Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                {isPartnerRequester ? 'Request QR Stock Order' : 'Create Seller Stock Order'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="p-4 sm:p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Seller / Distributor
                </label>
                <select
                  value={formPartnerId}
                  onChange={(e) => setFormPartnerId(e.target.value)}
                  disabled={roleKey === 'seller' && partners.length <= 1}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                >
                  {partners.length === 0 ? (
                    <option value="">Direct Partner Order</option>
                  ) : (
                    partners.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.city})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Order Quantity (QRs)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formQuantity}
                    onChange={(e) => {
                      const q = Number(e.target.value);
                      setFormQuantity(q);
                      setFormAmount(`₹${(q * 99).toLocaleString('en-IN')}`);
                    }}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Invoice Amount
                  </label>
                  <input
                    type="text"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Payment Method
                </label>
                <select
                  value={formPaymentMode}
                  onChange={(e) => setFormPaymentMode(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                >
                  <option value="Razorpay UPI">Razorpay UPI Instant</option>
                  <option value="NEFT / Bank Transfer">NEFT / RTGS Bank Transfer</option>
                  <option value="Credit Terms / 15 Days">Seller Credit Terms (15 Days)</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40 text-[11px] text-blue-700 dark:text-blue-300 font-medium">
                Note: QR tags are released to the Seller / Seller Admin only after a Super Admin or Admin approves this order request.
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
                  disabled={submitting}
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Order Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approve Order & Assign QRs Modal (Super Admin / Admin only) */}
      {approveModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-bold font-grotesk text-slate-900 dark:text-white">
                  Approve Order & Release QRs
                </h3>
              </div>
              <button
                onClick={() => setApproveModalOrder(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApproveSubmit} className="p-4 sm:p-5 space-y-4">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#151926] border border-slate-200 dark:border-[#22293e] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Order:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{approveModalOrder.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Partner:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{approveModalOrder.sellerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Requested Qty:</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{approveModalOrder.quantity} QRs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Available Warehouse Stock:</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {stockInfo.availableCount} QRs ({stockInfo.nextAvailablePrefix}-{stockInfo.nextAvailableSerial}+)
                  </span>
                </div>
              </div>

              {!approveModalOrder.seller_id && partners.length > 0 && (
                <div>
                  <label className="block text-[11px] font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Assign To Seller / Seller Admin *
                  </label>
                  <select
                    value={approvePartnerId}
                    onChange={(e) => setApprovePartnerId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                    required
                  >
                    {partners.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.city})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Batch Prefix (Optional)
                  </label>
                  <input
                    type="text"
                    value={approvePrefix}
                    onChange={(e) => setApprovePrefix(e.target.value.toUpperCase())}
                    placeholder={stockInfo.nextAvailablePrefix || 'RT'}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Start Serial (Blank = Auto)
                  </label>
                  <input
                    type="number"
                    value={approveStartSerial}
                    onChange={(e) => setApproveStartSerial(e.target.value)}
                    placeholder={`Auto (${stockInfo.nextAvailableSerial})`}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={approveMarkPaid}
                  onChange={(e) => setApproveMarkPaid(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Mark assigned QR tags as PAID immediately (otherwise UNPAID until sold/paid)</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setApproveModalOrder(null)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-grotesk disabled:opacity-60"
                >
                  {submitting ? 'Approving...' : `Approve & Assign ${approveModalOrder.quantity} QRs`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Order Modal */}
      {rejectModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-base font-bold font-grotesk text-slate-900 dark:text-white">
                Reject Order Request ({rejectModalOrder.id})
              </h3>
              <button
                onClick={() => setRejectModalOrder(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleRejectSubmit} className="p-4 sm:p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                  Rejection Reason
                </label>
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Payment pending verification / Insufficient details"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModalOrder(null)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold font-grotesk disabled:opacity-60"
                >
                  {submitting ? 'Rejecting...' : 'Reject Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
