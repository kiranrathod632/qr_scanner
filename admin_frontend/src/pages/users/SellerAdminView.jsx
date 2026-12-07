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
  QrCode,
  IndianRupee,
  Store,
  CreditCard
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function SellerAdminView() {
  const { roleKey } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Form states for Create/Edit Seller Admin
  const [formName, setFormName] = useState('');
  const [formDistributor, setFormDistributor] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formTerritory, setFormTerritory] = useState('');
  const [formQuota, setFormQuota] = useState(1000);
  const [successMessage, setSuccessMessage] = useState('');

  // Dossier / Eye Details Modal state
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [selectedAdminId, setSelectedAdminId] = useState(null);
  const [details, setDetails] = useState(null);
  const [detailsError, setDetailsError] = useState('');

  // Sell More QRs Modal state
  const [sellModalOpen, setSellModalOpen] = useState(false);
  const [sellPrefix, setSellPrefix] = useState('RT');
  const [sellStartSerial, setSellStartSerial] = useState(10001);
  const [sellQuantity, setSellQuantity] = useState(100);
  const [sellRatePerTag, setSellRatePerTag] = useState(99);
  const [sellTotalAmount, setSellTotalAmount] = useState(9900);
  const [sellPaidAmount, setSellPaidAmount] = useState(9900);
  const [sellPaymentMode, setSellPaymentMode] = useState('Razorpay UPI');
  const [sellReferenceId, setSellReferenceId] = useState('');
  const [sellNote, setSellNote] = useState('');
  const [sellSubmitting, setSellSubmitting] = useState(false);

  // Record Payment Modal state
  const [payModalOrder, setPayModalOrder] = useState(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMode, setPayMode] = useState('Razorpay UPI');
  const [payReferenceId, setPayReferenceId] = useState('');
  const [payNote, setPayNote] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  const canSellOrRecordPayment = roleKey !== 'seller_admin' && roleKey !== 'seller';

  const fetchAdmins = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.users.listSellerAdmins();
      setAdmins(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load Seller Admins');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const loadDetails = useCallback(async (adminId) => {
    setDetailsLoading(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.getSellerAdminDetails(adminId);
      setDetails(res.data);
    } catch (err) {
      setDetailsError(err.message || 'Failed to load Seller Admin details');
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  const handleOpenDetails = async (admin) => {
    setSelectedAdminId(admin._id);
    setDetails(null);
    setDetailsOpen(true);
    await loadDetails(admin._id);
  };

  const handleOpenSellModal = () => {
    const prefix = details?.nextAvailablePrefix || 'RT';
    const start = details?.nextAvailableSerial || 10001;
    const qty = Math.min(100, details?.availableWarehouseCount || 100);
    const total = qty * 99;
    setSellPrefix(prefix);
    setSellStartSerial(start);
    setSellQuantity(qty);
    setSellRatePerTag(99);
    setSellTotalAmount(total);
    setSellPaidAmount(total);
    setSellPaymentMode('Razorpay UPI');
    setSellReferenceId('');
    setSellNote('');
    setDetailsError('');
    setSellModalOpen(true);
  };

  const handleSellSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAdminId) return;
    setSellSubmitting(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.sellQrToSellerAdmin(selectedAdminId, {
        prefix: sellPrefix,
        startSerial: Number(sellStartSerial),
        quantity: Number(sellQuantity),
        totalAmount: Number(sellTotalAmount),
        paidAmount: Number(sellPaidAmount),
        paymentMode: sellPaymentMode,
        referenceId: sellReferenceId,
        note: sellNote
      });
      setSellModalOpen(false);
      setSuccessMessage(res.message || 'QR stock sold and allocated!');
      await Promise.all([loadDetails(selectedAdminId), fetchAdmins()]);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      setDetailsError(err.message || 'Failed to sell QR batch');
    } finally {
      setSellSubmitting(false);
    }
  };

  const handleOpenRecordPayment = (order) => {
    setPayModalOrder(order);
    setPayAmount(order.pendingAmount);
    setPayMode('Razorpay UPI');
    setPayReferenceId('');
    setPayNote('');
    setDetailsError('');
  };

  const handleRecordPaymentSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAdminId || !payModalOrder) return;
    setPaySubmitting(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.recordSellerAdminPayment(
        selectedAdminId,
        payModalOrder._id,
        {
          amount: Number(payAmount),
          paymentMode: payMode,
          referenceId: payReferenceId,
          note: payNote
        }
      );
      setPayModalOrder(null);
      setSuccessMessage(res.message || 'Payment recorded!');
      await Promise.all([loadDetails(selectedAdminId), fetchAdmins()]);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      setDetailsError(err.message || 'Failed to record payment');
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingAdmin(null);
    setFormName('');
    setFormDistributor('');
    setFormPhone('');
    setFormEmail('');
    setFormPassword('');
    setFormTerritory('');
    setFormQuota(1000);
    setModalOpen(true);
  };

  const handleOpenEdit = (admin) => {
    setEditingAdmin(admin);
    setFormName(admin.name);
    setFormDistributor(admin.distributorName);
    setFormPhone(admin.phone);
    setFormEmail(admin.email);
    setFormPassword('');
    setFormTerritory(admin.territory);
    setFormQuota(admin.allocatedQuota);
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingAdmin) {
        await adminApi.users.updateSellerAdmin(editingAdmin._id, {
          name: formName,
          distributorName: formDistributor,
          phone: formPhone,
          email: formEmail,
          territory: formTerritory,
          allocatedQuota: Number(formQuota)
        });
        setSuccessMessage('Seller Admin updated successfully!');
      } else {
        await adminApi.users.createSellerAdmin({
          name: formName,
          distributorName: formDistributor,
          phone: formPhone,
          email: formEmail,
          password: formPassword,
          territory: formTerritory,
          allocatedQuota: Number(formQuota)
        });
        setSuccessMessage('New Seller Admin added successfully!');
      }
      await fetchAdmins();
      setModalOpen(false);
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save Seller Admin');
    }
  };

  const handleDelete = async (admin) => {
    if (!confirm(`Delete Seller Admin ${admin.distributorName}?`)) return;
    try {
      await adminApi.users.deleteSellerAdmin(admin._id);
      await fetchAdmins();
    } catch (err) {
      setError(err.message || 'Failed to delete Seller Admin');
    }
  };

  const filteredAdmins = admins.filter(
    (a) =>
      a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.distributorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.territory.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.phone.includes(searchTerm)
  );

  const paymentBadgeClass = (status) => {
    if (status === 'Paid') {
      return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800';
    }
    if (status === 'Partial') {
      return 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800';
    }
    if (status === 'Pending') {
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800';
    }
    return 'bg-slate-100 dark:bg-[#1a2030] text-slate-500 border border-slate-200 dark:border-[#263048]';
  };

  const projectedSellStatus =
    Number(sellTotalAmount) === 0 || Number(sellPaidAmount) >= Number(sellTotalAmount)
      ? 'Paid'
      : Number(sellPaidAmount) > 0
      ? 'Partial'
      : 'Pending';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>User Management</span>
            <span>/</span>
            <span>Seller Admin</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Seller Admin / Distributors
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Regional franchise heads supervising local retail sellers, QR stock purchases, and payment tracking.
          </p>
        </div>

        <button onClick={handleOpenCreate} className="admin-btn-primary self-start sm:self-center">
          <Plus className="w-4 h-4" />
          <span>Add Seller Admin</span>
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
              placeholder="Search distributor, name, territory..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {admins.length} Total Distributors
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">ID</th>
                <th className="py-3 px-3">Distributor Organization</th>
                <th className="py-3 px-3">Manager Name</th>
                <th className="py-3 px-3">Mobile Number</th>
                <th className="py-3 px-3">Assigned Territory</th>
                <th className="py-3 px-3 text-center">Managed Sellers</th>
                <th className="py-3 px-3 text-center">QRs (Sold / Assigned)</th>
                <th className="py-3 px-3">Payment Status</th>
                <th className="py-3 px-3">Paid / Billed</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-6 text-center text-slate-400">
                    Loading distributors...
                  </td>
                </tr>
              ) : filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-6 text-center text-slate-400">
                    No distributors found.
                  </td>
                </tr>
              ) : (
                filteredAdmins.map((admin) => (
                  <tr key={admin._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                      {admin.id}
                    </td>

                    <td className="py-3 px-3 font-bold font-grotesk text-slate-900 dark:text-white text-sm">
                      {admin.distributorName}
                    </td>

                    <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200">
                      {admin.name}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {admin.phone || '—'}
                    </td>

                    <td className="py-3 px-3">
                      <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 font-medium">
                        <MapPin className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        <span>{admin.territory}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                      {admin.managedSellers} Sellers
                    </td>

                    <td className="py-3 px-3 text-center">
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {admin.soldCount}
                      </span>
                      <span className="text-slate-400 font-mono">
                        {' '}
                        / {admin.assignedQrs ?? admin.allocatedQuota}
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk ${paymentBadgeClass(
                          admin.paymentStatus || 'No Orders'
                        )}`}
                      >
                        {admin.paymentStatus || 'No Orders'}
                      </span>
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {(admin.totalBilled || 0) > 0
                        ? `₹${Number(admin.totalPaid || 0).toLocaleString('en-IN')} / ₹${Number(
                            admin.totalBilled || 0
                          ).toLocaleString('en-IN')}`
                        : '—'}
                    </td>

                    <td className="py-3 px-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        {admin.status}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenDetails(admin)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="View Details, Payments & Sell QRs"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(admin)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="Edit Distributor"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(admin)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="Delete Distributor"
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

      {/* Add / Edit Seller Admin Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                {editingAdmin ? 'Edit Seller Admin' : 'Add New Seller Admin'}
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
                  Distributor / Organization Name
                </label>
                <input
                  type="text"
                  value={formDistributor}
                  onChange={(e) => setFormDistributor(e.target.value)}
                  placeholder="e.g. Metro Auto Distributors"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Manager Name
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+91 98201 12345"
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
                    placeholder="distributor@ridetag.in (optional)"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                {!editingAdmin && (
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
                    Territory / Region
                  </label>
                  <input
                    type="text"
                    value={formTerritory}
                    onChange={(e) => setFormTerritory(e.target.value)}
                    placeholder="e.g. Mumbai & Thane"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    QR Stock Quota
                  </label>
                  <input
                    type="number"
                    value={formQuota}
                    onChange={(e) => setFormQuota(e.target.value)}
                    placeholder="1000"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs font-mono font-bold"
                  />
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
                  {editingAdmin ? 'Save Changes' : 'Create Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Eye Button: Seller Admin Dossier / Details, Payment Ledger & Sell QRs Modal */}
      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider font-grotesk text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-900/40">
                    {details?.admin?.id || 'Distributor Dossier'}
                  </span>
                  {details?.summary?.overallPaymentStatus && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk ${paymentBadgeClass(
                        details.summary.overallPaymentStatus
                      )}`}
                    >
                      {details.summary.overallPaymentStatus}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                  {details?.admin?.distributorName || 'Loading Distributor Details...'}
                </h3>
                {details?.admin && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[details.admin.name, details.admin.phone, details.admin.email, details.admin.territory]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                {canSellOrRecordPayment && details && (
                  <button
                    onClick={handleOpenSellModal}
                    className="admin-btn-primary text-xs py-2 px-3.5 font-grotesk"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>Sell / Allocate More QRs</span>
                  </button>
                )}
                <button
                  onClick={() => setDetailsOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
              {detailsError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {detailsError}
                </div>
              )}

              {detailsLoading || !details ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Loading distributor QR inventory and payment ledger...
                </div>
              ) : (
                <>
                  {/* 4 KPI Summary Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/70 dark:bg-[#151926]">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-grotesk">
                        Total QRs Sold to Admin
                      </div>
                      <div className="text-xl font-black font-grotesk text-slate-900 dark:text-white mt-1">
                        {details.summary.totalQrsAllocated} QRs
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Activated: {details.summary.totalQrsActivated} • In-Hand: {details.summary.inHandQrs}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/70 dark:bg-[#151926]">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-grotesk">
                        Total Billed Amount
                      </div>
                      <div className="text-xl font-black font-grotesk text-slate-900 dark:text-white mt-1">
                        ₹{Number(details.summary.totalBilled || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {details.orders.length} Stock Order{details.orders.length === 1 ? '' : 's'}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-grotesk">
                        Total Payment Received
                      </div>
                      <div className="text-xl font-black font-grotesk text-emerald-700 dark:text-emerald-400 mt-1">
                        ₹{Number(details.summary.totalPaid || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
                        Verified settlements
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 font-grotesk">
                        Pending Balance Due
                      </div>
                      <div className="text-xl font-black font-grotesk text-amber-700 dark:text-amber-400 mt-1">
                        ₹{Number(details.summary.pendingAmount || 0).toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">
                        Status: {details.summary.overallPaymentStatus}
                      </div>
                    </div>
                  </div>

                  {/* QR Purchases & Payment Status Ledger */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-grotesk font-extrabold text-sm text-slate-900 dark:text-white">
                        QR Stock Sales & Payment History
                      </h4>
                      <span className="text-[11px] font-mono text-slate-400">
                        Warehouse Stock Ready: {details.availableWarehouseCount} QRs
                      </span>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 dark:border-[#1e2436] rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-[#1e2436] bg-slate-50 dark:bg-[#141824] text-[10px] font-bold font-grotesk text-slate-400 uppercase tracking-wider">
                            <th className="py-2.5 px-3">Order ID</th>
                            <th className="py-2.5 px-3">Date &amp; Mode</th>
                            <th className="py-2.5 px-3">QR Range</th>
                            <th className="py-2.5 px-3">Qty &amp; Status</th>
                            <th className="py-2.5 px-3">Total Bill</th>
                            <th className="py-2.5 px-3">Paid</th>
                            <th className="py-2.5 px-3">Pending</th>
                            <th className="py-2.5 px-3">Payment Status</th>
                            <th className="py-2.5 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
                          {details.orders.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-6 text-center text-slate-400">
                                No QR stock sold to this distributor yet. Click &ldquo;Sell / Allocate More QRs&rdquo; to assign QRs.
                              </td>
                            </tr>
                          ) : (
                            details.orders.map((o) => (
                              <tr key={o._id} className="hover:bg-slate-50/70 dark:hover:bg-[#161c2b]/40">
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                                  {o.id}
                                </td>
                                <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400">
                                  {o.orderDate} • {o.paymentMode}
                                </td>
                                <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                                  {o.tagRange !== '—' ? o.tagRange : o.packType}
                                </td>
                                <td className="py-2.5 px-3 text-[11px] text-slate-500 dark:text-slate-400">
                                  {o.quantity} QRs • {o.dispatchStatus}
                                </td>
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                                  ₹{o.totalAmount.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                  ₹{o.paidAmount.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3 font-mono font-bold text-amber-600 dark:text-amber-400">
                                  ₹{o.pendingAmount.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk ${paymentBadgeClass(
                                      o.paymentStatus
                                    )}`}
                                  >
                                    {o.paymentStatus}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  {o.pendingAmount > 0 && canSellOrRecordPayment ? (
                                    <button
                                      onClick={() => handleOpenRecordPayment(o)}
                                      className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold font-grotesk transition"
                                    >
                                      Record Payment
                                    </button>
                                  ) : (
                                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                      {o.pendingAmount === 0 ? 'Cleared ✓' : 'Due'}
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

                  {/* Managed Sellers under this Distributor */}
                  <div className="space-y-2">
                    <h4 className="font-grotesk font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Store className="w-4 h-4 text-blue-600" />
                      <span>Managed Retail Sellers ({details.sellers.length})</span>
                    </h4>
                    {details.sellers.length === 0 ? (
                      <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1e2436] text-xs text-slate-400">
                        No retail sellers linked to this Seller Admin yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {details.sellers.map((s) => (
                          <div
                            key={s._id}
                            className="p-3 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/60 dark:bg-[#151926] flex items-center justify-between text-xs"
                          >
                            <div>
                              <div className="font-bold font-grotesk text-slate-900 dark:text-white">
                                {s.shopName}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {s.ownerName} • {s.city}
                              </div>
                            </div>
                            <div className="text-right font-mono">
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">{s.soldQrs}</span>
                              <span className="text-slate-400"> / {s.assignedQrs} QRs</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sell / Allocate QRs to Seller Admin Sub-Modal */}
      {sellModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold font-grotesk text-slate-900 dark:text-white">
                  Sell & Allocate QRs to {details?.admin?.distributorName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Available Warehouse Stock: <strong>{details?.availableWarehouseCount || 0} QRs</strong>
                </p>
              </div>
              <button
                onClick={() => setSellModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSellSubmit} className="p-4 sm:p-5 space-y-4">
              {detailsError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {detailsError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Prefix
                  </label>
                  <input
                    type="text"
                    value={sellPrefix}
                    onChange={(e) => setSellPrefix(e.target.value.toUpperCase())}
                    list="sell-prefix-options"
                    placeholder="MH / RT"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold uppercase"
                    required
                  />
                  <datalist id="sell-prefix-options">
                    {(details?.availablePrefixes || []).map((p) => (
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
                    value={sellStartSerial}
                    onChange={(e) => setSellStartSerial(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Quantity (QRs)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={sellQuantity}
                    onChange={(e) => {
                      const q = Number(e.target.value);
                      setSellQuantity(q);
                      const newTotal = q * Number(sellRatePerTag || 0);
                      setSellTotalAmount(newTotal);
                      setSellPaidAmount(newTotal);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#141824] border border-slate-200 dark:border-[#1e2436] flex items-center justify-between text-xs">
                <span className="text-slate-500">Tag Range to Assign:</span>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  {sellPrefix}-{sellStartSerial} ➔ {sellPrefix}-{sellStartSerial + Number(sellQuantity || 0) - 1}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Rate / QR (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={sellRatePerTag}
                    onChange={(e) => {
                      const r = Number(e.target.value);
                      setSellRatePerTag(r);
                      const newTotal = Number(sellQuantity || 0) * r;
                      setSellTotalAmount(newTotal);
                      setSellPaidAmount(newTotal);
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Total Bill (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={sellTotalAmount}
                    onChange={(e) => setSellTotalAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Paid Now (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={sellTotalAmount}
                    value={sellPaidAmount}
                    onChange={(e) => setSellPaidAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSellPaidAmount(sellTotalAmount)}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#22293e] hover:bg-slate-100 dark:hover:bg-[#1c2234] font-semibold"
                  >
                    Full Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => setSellPaidAmount(Math.round(sellTotalAmount / 2))}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#22293e] hover:bg-slate-100 dark:hover:bg-[#1c2234] font-semibold"
                  >
                    50% Partial
                  </button>
                  <button
                    type="button"
                    onClick={() => setSellPaidAmount(0)}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-[#22293e] hover:bg-slate-100 dark:hover:bg-[#1c2234] font-semibold"
                  >
                    ₹0 Pending
                  </button>
                </div>

                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk ${paymentBadgeClass(
                    projectedSellStatus
                  )}`}
                >
                  Status: {projectedSellStatus}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Payment Mode
                  </label>
                  <select
                    value={sellPaymentMode}
                    onChange={(e) => setSellPaymentMode(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  >
                    <option value="Razorpay UPI">Razorpay UPI</option>
                    <option value="NEFT / Bank Transfer">NEFT / Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Credit Terms">Credit Terms</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    UTR / Reference ID
                  </label>
                  <input
                    type="text"
                    value={sellReferenceId}
                    onChange={(e) => setSellReferenceId(e.target.value)}
                    placeholder="Optional UTR / Ref"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSellModalOpen(false)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sellSubmitting}
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk"
                >
                  {sellSubmitting ? 'Processing...' : `Confirm Sale (${sellQuantity} QRs)`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Sub-Modal */}
      {payModalOrder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold font-grotesk text-slate-900 dark:text-white">
                  Record Payment ({payModalOrder.id})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Pending Due: <strong>₹{payModalOrder.pendingAmount.toLocaleString('en-IN')}</strong>
                </p>
              </div>
              <button
                onClick={() => setPayModalOrder(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPaymentSubmit} className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Payment Amount Received (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  max={payModalOrder.pendingAmount}
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Payment Mode
                  </label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  >
                    <option value="Razorpay UPI">Razorpay UPI</option>
                    <option value="NEFT / Bank Transfer">NEFT / Bank Transfer</option>
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    UTR / Ref ID
                  </label>
                  <input
                    type="text"
                    value={payReferenceId}
                    onChange={(e) => setPayReferenceId(e.target.value)}
                    placeholder="UTR / Txn ID"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g. Second installment received"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setPayModalOrder(null)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting}
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk"
                >
                  {paySubmitting ? 'Saving...' : `Save Payment (₹${payAmount})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
