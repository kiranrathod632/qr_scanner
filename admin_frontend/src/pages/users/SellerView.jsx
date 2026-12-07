import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  MapPin,
  Edit2,
  Trash2,
  CheckCircle2,
  X,
  Eye,
  Lock
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function SellerView() {
  const { roleKey } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSeller, setEditingSeller] = useState(null);
  const [sellers, setSellers] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formShop, setFormShop] = useState('');
  const [formOwner, setFormOwner] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formParentUserId, setFormParentUserId] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Seller Eye Details Modal (Paid vs Unpaid vs Activated QRs)
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [selectedSellerId, setSelectedSellerId] = useState(null);
  const [sellerDetails, setSellerDetails] = useState(null);
  const [detailsError, setDetailsError] = useState('');
  const [markPaidCount, setMarkPaidCount] = useState(1);
  const [activateCount, setActivateCount] = useState(1);
  const [actionBusy, setActionBusy] = useState(false);

  const canActivate = !['seller', 'customer'].includes(roleKey);

  const fetchSellers = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.users.listSellers();
      setSellers(res.data?.sellers || []);
      setDistributors(res.data?.distributors || []);
    } catch (err) {
      setError(err.message || 'Failed to load sellers');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSellers();
  }, [fetchSellers]);

  const loadSellerDetails = useCallback(async (sellerId) => {
    setDetailsLoading(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.getSellerDetails(sellerId);
      setSellerDetails(res.data);
      const summary = res.data?.summary || {};
      setMarkPaidCount(Math.min(4, summary.unpaidCount || 1));
      setActivateCount(summary.paidReadyToActivateCount || 1);
    } catch (err) {
      setDetailsError(err.message || 'Failed to load seller QR stock');
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  const handleOpenDetails = async (seller) => {
    setSelectedSellerId(seller._id);
    setSellerDetails(null);
    setDetailsOpen(true);
    await loadSellerDetails(seller._id);
  };

  const handleMarkBatchPaid = async (e) => {
    e.preventDefault();
    if (!selectedSellerId) return;
    setActionBusy(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.markSellerTagsPaid(selectedSellerId, {
        count: Number(markPaidCount)
      });
      setSuccessMessage(res.message || 'Marked tags as PAID');
      await Promise.all([loadSellerDetails(selectedSellerId), fetchSellers()]);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      setDetailsError(err.message || 'Failed to mark tags as paid');
    } finally {
      setActionBusy(false);
    }
  };

  const handleActivatePaidBatch = async (e) => {
    e.preventDefault();
    if (!selectedSellerId) return;
    setActionBusy(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.activateSellerPaidTags(selectedSellerId, {
        count: Number(activateCount)
      });
      setSuccessMessage(res.message || 'Activated PAID QR tags');
      await Promise.all([loadSellerDetails(selectedSellerId), fetchSellers()]);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      setDetailsError(err.message || 'Failed to activate paid QR tags');
    } finally {
      setActionBusy(false);
    }
  };

  const handleMarkSingleTagPaid = async (tag) => {
    setActionBusy(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.markSellerTagsPaid(selectedSellerId, {
        tagIds: [tag._id]
      });
      setSuccessMessage(res.message || `Marked ${tag.tagId} as PAID`);
      await Promise.all([loadSellerDetails(selectedSellerId), fetchSellers()]);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setDetailsError(err.message || 'Failed to mark tag as paid');
    } finally {
      setActionBusy(false);
    }
  };

  const handleActivateSingleTag = async (tag) => {
    setActionBusy(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.activateSellerPaidTags(selectedSellerId, {
        tagIds: [tag._id]
      });
      setSuccessMessage(res.message || `Activated ${tag.tagId}`);
      await Promise.all([loadSellerDetails(selectedSellerId), fetchSellers()]);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setDetailsError(err.message || 'Failed to activate tag');
    } finally {
      setActionBusy(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingSeller(null);
    setFormShop('');
    setFormOwner('');
    setFormPhone('');
    setFormEmail('');
    setFormPassword('');
    setFormCity('');
    setFormParentUserId(distributors[0]?._id || '');
    setModalOpen(true);
  };

  const handleOpenEdit = (seller) => {
    setEditingSeller(seller);
    setFormShop(seller.shopName);
    setFormOwner(seller.ownerName);
    setFormPhone(seller.phone);
    setFormEmail(seller.email || '');
    setFormPassword('');
    setFormCity(seller.city);
    setFormParentUserId(seller.parentUserId || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingSeller) {
        await adminApi.users.updateSeller(editingSeller._id, {
          shopName: formShop,
          ownerName: formOwner,
          phone: formPhone,
          email: formEmail,
          city: formCity,
          parentUserId: formParentUserId || null
        });
        setSuccessMessage('Seller profile updated successfully!');
      } else {
        await adminApi.users.createSeller({
          shopName: formShop,
          ownerName: formOwner,
          phone: formPhone,
          email: formEmail,
          password: formPassword,
          city: formCity,
          parentUserId: formParentUserId || null
        });
        setSuccessMessage('New Seller registered successfully!');
      }
      await fetchSellers();
      setModalOpen(false);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save seller');
    }
  };

  const handleDelete = async (seller) => {
    if (!confirm(`Remove seller ${seller.shopName}?`)) return;
    try {
      await adminApi.users.deleteSeller(seller._id);
      await fetchSellers();
    } catch (err) {
      setError(err.message || 'Failed to delete seller');
    }
  };

  const filteredSellers = sellers.filter(
    (s) =>
      s.shopName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.phone.includes(searchTerm)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>User Management</span>
            <span>/</span>
            <span>Seller</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Seller & Retail Shops
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Local garages, accessory shops, and retail agents. Only PAID QRs sold by sellers can be activated.
          </p>
        </div>

        <button onClick={handleOpenCreate} className="admin-btn-primary self-start sm:self-center">
          <Plus className="w-4 h-4" />
          <span>Register New Seller</span>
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

      <div className="admin-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by shop name, owner, city..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {sellers.length} Active Sellers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">ID</th>
                <th className="py-3 px-3">Shop Name</th>
                <th className="py-3 px-3">Distributor</th>
                <th className="py-3 px-3">Owner Name</th>
                <th className="py-3 px-3">Mobile Number</th>
                <th className="py-3 px-3">Location</th>
                <th className="py-3 px-3 text-center">QRs (Paid / Assigned)</th>
                <th className="py-3 px-3 text-center">Activated</th>
                <th className="py-3 px-3 text-right">Commission Wallet</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-6 text-center text-slate-400">
                    Loading sellers...
                  </td>
                </tr>
              ) : filteredSellers.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-6 text-center text-slate-400">
                    No sellers registered.
                  </td>
                </tr>
              ) : (
                filteredSellers.map((seller) => (
                  <tr key={seller._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                      {seller.id}
                    </td>

                    <td className="py-3 px-3 font-bold font-grotesk text-slate-900 dark:text-white text-sm">
                      {seller.shopName}
                    </td>

                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                      {seller.distributor}
                    </td>

                    <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200">
                      {seller.ownerName}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {seller.phone || '—'}
                    </td>

                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 font-medium">
                        <MapPin className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        <span>{seller.city}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center font-mono">
                      <span className="font-bold text-blue-600 dark:text-blue-400">{seller.paidQrs ?? 0} Paid</span>
                      <span className="text-slate-400"> / {seller.assignedQrs}</span>
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {seller.soldQrs} Active
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {seller.walletBalance}
                    </td>

                    <td className="py-3 px-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        {seller.status}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenDetails(seller)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="View Seller QR Stock, Payments & Activate Paid QRs"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(seller)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="Edit Seller"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(seller)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="Delete Seller"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Seller Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                {editingSeller ? 'Edit Seller Profile' : 'Register New Seller'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Shop / Store Name
                </label>
                <input
                  type="text"
                  value={formShop}
                  onChange={(e) => setFormShop(e.target.value)}
                  placeholder="e.g. Patil Car Accessories & Spares"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    value={formOwner}
                    onChange={(e) => setFormOwner(e.target.value)}
                    placeholder="e.g. Vikas Patil"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+91 98334 56789"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Login Email <span className="text-slate-400 font-normal normal-case">(Optional)</span>
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="seller@ridetag.in (optional)"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                {!editingSeller && (
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                      Login Password
                    </label>
                    <input
                      type="password"
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      placeholder="Default: Password@123"
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    City & Area
                  </label>
                  <input
                    type="text"
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    placeholder="e.g. Pune (FC Road)"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Assigned Distributor
                  </label>
                  <select
                    value={formParentUserId}
                    onChange={(e) => setFormParentUserId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  >
                    <option value="">Direct / HQ</option>
                    {distributors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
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
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk"
                >
                  {editingSeller ? 'Save Changes' : 'Register Seller'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Eye Button: Seller QR Stock, Payment Status & Paid-Only Activation Modal */}
      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider font-grotesk text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-900/40">
                  {sellerDetails?.seller?.id || 'Seller QR Stock'}
                </span>
                <h3 className="text-lg font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                  {sellerDetails?.seller?.shopName || 'Loading Seller Stock...'}
                </h3>
                {sellerDetails?.seller && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {sellerDetails.seller.ownerName} • {sellerDetails.seller.phone} • {sellerDetails.seller.city} • Parent: {sellerDetails.seller.distributor}
                  </p>
                )}
              </div>

              <button
                onClick={() => setDetailsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
              {detailsError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {detailsError}
                </div>
              )}

              {detailsLoading || !sellerDetails ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Loading seller QR tags and payment status...
                </div>
              ) : (
                <>
                  {/* 4 Summary Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/70 dark:bg-[#151926]">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-grotesk">
                        Assigned QRs
                      </div>
                      <div className="text-xl font-black font-grotesk text-slate-900 dark:text-white mt-1">
                        {sellerDetails.summary.totalAssigned} QRs
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-grotesk">
                        Paid QRs
                      </div>
                      <div className="text-xl font-black font-grotesk text-emerald-700 dark:text-emerald-400 mt-1">
                        {sellerDetails.summary.paidCount} Paid
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 font-grotesk">
                        Unpaid / Pending QRs
                      </div>
                      <div className="text-xl font-black font-grotesk text-amber-700 dark:text-amber-400 mt-1">
                        {sellerDetails.summary.unpaidCount} Unpaid
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 font-grotesk">
                        Activated QRs
                      </div>
                      <div className="text-xl font-black font-grotesk text-blue-700 dark:text-blue-400 mt-1">
                        {sellerDetails.summary.activatedCount} Active / {sellerDetails.summary.deactiveCount ?? (sellerDetails.summary.totalAssigned - sellerDetails.summary.activatedCount)} Deactive
                      </div>
                      <div className="text-[10px] text-blue-600/80 dark:text-blue-400/80 mt-0.5">
                        {sellerDetails.summary.paidReadyToActivateCount} Paid ready to activate
                      </div>
                    </div>
                  </div>

                  {/* Quick Batch Actions: Mark Sold QRs Paid & Activate Only Paid QRs */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <form
                      onSubmit={handleMarkBatchPaid}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/60 dark:bg-[#141824] flex items-end gap-2.5"
                    >
                      <div className="flex-1">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 font-grotesk mb-1">
                          Mark Sold QRs as Paid (e.g. 4 of 10)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max={Math.max(1, sellerDetails.summary.unpaidCount)}
                          value={markPaidCount}
                          onChange={(e) => setMarkPaidCount(Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono font-bold"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={actionBusy || sellerDetails.summary.unpaidCount === 0}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold font-grotesk transition"
                      >
                        Mark {markPaidCount} Paid
                      </button>
                    </form>

                    {canActivate && (
                      <form
                        onSubmit={handleActivatePaidBatch}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/60 dark:bg-[#141824] flex items-end gap-2.5"
                      >
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 font-grotesk mb-1">
                            Activate Paid QRs Only ({sellerDetails.summary.paidReadyToActivateCount} Paid Ready)
                          </label>
                          <input
                            type="number"
                            min="1"
                            max={Math.max(1, sellerDetails.summary.paidReadyToActivateCount)}
                            value={activateCount}
                            onChange={(e) => setActivateCount(Number(e.target.value))}
                            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono font-bold"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={actionBusy || sellerDetails.summary.paidReadyToActivateCount === 0}
                          className="admin-btn-primary text-xs py-2 px-3.5 font-grotesk"
                        >
                          Activate {activateCount} Paid
                        </button>
                      </form>
                    )}
                  </div>

                  {/* Per-Tag Table */}
                  <div className="overflow-x-auto border border-slate-200 dark:border-[#1e2436] rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[#1e2436] bg-slate-50 dark:bg-[#141824] text-[10px] font-bold font-grotesk text-slate-400 uppercase tracking-wider">
                          <th className="py-2.5 px-3">Tag Code</th>
                          <th className="py-2.5 px-3">Payment Status</th>
                          <th className="py-2.5 px-3">QR Status</th>
                          <th className="py-2.5 px-3">Linked Vehicle</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
                        {sellerDetails.tags.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-slate-400">
                              No QR tags assigned to this seller yet.
                            </td>
                          </tr>
                        ) : (
                          sellerDetails.tags.map((t) => (
                            <tr key={t._id} className="hover:bg-slate-50/70 dark:hover:bg-[#161c2b]/40">
                              <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                                {t.tagId}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk ${
                                    t.isPaid
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                                  }`}
                                >
                                  {t.paymentStatus}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk ${
                                    t.isActivated
                                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                                  }`}
                                >
                                  {t.isActivated ? 'Active' : 'Deactive'}
                                </span>
                                {!t.isActivated && t.isBlocked && (
                                  <span className="ml-1 text-[10px] text-rose-500 font-semibold">(Blocked)</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                                {t.linkedVehicle}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {!t.isPaid && !t.isBlocked && (
                                    <button
                                      onClick={() => handleMarkSingleTagPaid(t)}
                                      disabled={actionBusy}
                                      className="px-2 py-1 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold font-grotesk"
                                    >
                                      Mark Paid
                                    </button>
                                  )}
                                  {!t.isActivated && !t.isBlocked && canActivate && (
                                    t.isPaid ? (
                                      <button
                                        onClick={() => handleActivateSingleTag(t)}
                                        disabled={actionBusy}
                                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold font-grotesk"
                                      >
                                        Activate
                                      </button>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#1a2030] text-slate-400 text-[10px] font-semibold">
                                        <Lock className="w-2.5 h-2.5" />
                                        Unpaid
                                      </span>
                                    )
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
