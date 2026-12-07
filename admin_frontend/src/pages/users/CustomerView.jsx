import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Phone,
  Plus,
  CheckCircle2,
  X,
  UserPlus,
  Ban,
  ShieldCheck,
  Eye,
  Car,
  QrCode,
  ScanLine,
  Trash2
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import QrScannerInput from '../../components/QrScannerInput';

const EMERGENCY_RELATIONS = [
  'Father',
  'Mother',
  'Husband',
  'Wife',
  'Son',
  'Daughter',
  'Brother',
  'Sister',
  'Friend'
];

export default function CustomerView() {
  const { roleKey } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Registration modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [availableTags, setAvailableTags] = useState([]);
  const [canActivateTag, setCanActivateTag] = useState(false);
  const [verifiedTagObj, setVerifiedTagObj] = useState(null);

  // Link QR to Existing Customer modal state
  const [linkModalCustomer, setLinkModalCustomer] = useState(null);
  const [linkTagObj, setLinkTagObj] = useState(null);
  const [linkVehicleNumber, setLinkVehicleNumber] = useState('');
  const [linkVehicleType, setLinkVehicleType] = useState('Car');
  const [linkVehicleModel, setLinkVehicleModel] = useState('');
  const [linkMarkPaid, setLinkMarkPaid] = useState(false);
  const [linkActivate, setLinkActivate] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [linkSubmitting, setLinkSubmitting] = useState(false);

  // Eye Details modal state
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [customerDetails, setCustomerDetails] = useState(null);
  const [detailAddEcOpen, setDetailAddEcOpen] = useState(false);
  const [detailEcForm, setDetailEcForm] = useState({
    full_name: '',
    mobile_number: '',
    relationship: 'Friend'
  });
  const [detailEcBusy, setDetailEcBusy] = useState(false);

  const emptyEmergencyContact = () => ({
    full_name: '',
    mobile_number: '',
    relationship: 'Friend'
  });

  const [form, setForm] = useState({
    full_name: '',
    mobile_number: '',
    email: '',
    blood_group: '',
    city: '',
    address: '',
    vehicle_number: '',
    vehicle_type: 'Car',
    vehicle_model: '',
    emergency_contacts: [emptyEmergencyContact()],
    tag_id: '',
    markTagPaid: false,
    activateTag: false
  });

  const fetchCustomers = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.users.listCustomers({ search: searchTerm });
      setCustomers(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(fetchCustomers, 200);
    return () => clearTimeout(timer);
  }, [fetchCustomers]);

  const openRegisterModal = async () => {
    setModalError('');
    setVerifiedTagObj(null);
    setForm({
      full_name: '',
      mobile_number: '',
      email: '',
      blood_group: '',
      city: '',
      address: '',
      vehicle_number: '',
      vehicle_type: 'Car',
      vehicle_model: '',
      emergency_contacts: [emptyEmergencyContact()],
      tag_id: '',
      markTagPaid: false,
      activateTag: false
    });
    setModalOpen(true);
    try {
      const res = await adminApi.users.getCustomerFormOptions();
      setAvailableTags(res.data?.tags || []);
      setCanActivateTag(Boolean(res.data?.canActivateTag));
    } catch {
      setAvailableTags([]);
      setCanActivateTag(false);
    }
  };

  const openLinkQrModal = async (cust) => {
    setLinkModalCustomer(cust);
    setLinkTagObj(null);
    setLinkVehicleNumber('');
    setLinkVehicleType('Car');
    setLinkVehicleModel('');
    setLinkMarkPaid(false);
    setLinkActivate(false);
    setLinkError('');
    try {
      const res = await adminApi.users.getCustomerFormOptions();
      setAvailableTags(res.data?.tags || []);
      setCanActivateTag(Boolean(res.data?.canActivateTag));
    } catch {
      setAvailableTags([]);
    }
  };

  const handleLinkQrSubmit = async (e) => {
    e.preventDefault();
    if (!linkModalCustomer || !linkTagObj?._id) {
      setLinkError('Please scan or select a QR sticker first');
      return;
    }
    setLinkError('');
    setLinkSubmitting(true);
    try {
      const res = await adminApi.users.linkQrToCustomer(linkModalCustomer._id, {
        tag_id: linkTagObj._id,
        vehicle_number: linkVehicleNumber,
        vehicle_type: linkVehicleType,
        vehicle_model: linkVehicleModel,
        markTagPaid: linkMarkPaid,
        activateTag: linkActivate
      });
      setSuccessMessage(res.message || 'QR tag linked successfully!');
      setLinkModalCustomer(null);
      await fetchCustomers();
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      setLinkError(err.message || 'Failed to link QR tag');
    } finally {
      setLinkSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      const cleanedContacts = (form.emergency_contacts || [])
        .filter((ec) => ec.full_name.trim() || ec.mobile_number.trim())
        .slice(0, 3);
      const primaryEc = cleanedContacts[0];
      const payload = {
        ...form,
        emergency_contacts: cleanedContacts,
        emergency_contact_name: primaryEc?.full_name || '',
        emergency_contact_number: primaryEc?.mobile_number || '',
        emergency_contact_relationship: primaryEc?.relationship || 'Friend',
        tag_id: form.tag_id || undefined
      };
      const res = await adminApi.users.createCustomer(payload);
      setSuccessMessage(res.message || 'Customer registered successfully!');
      setModalOpen(false);
      await fetchCustomers();
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err) {
      setModalError(err.message || 'Failed to register customer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (cust) => {
    setError('');
    try {
      const res = await adminApi.users.toggleCustomerStatus(cust._id);
      const updated = res.data || {};
      setCustomers((prev) =>
        prev.map((c) =>
          c._id === cust._id
            ? {
                ...c,
                status: updated.status || (c.status === 'Active' ? 'Blocked' : 'Active'),
                is_active: updated.is_active
              }
            : c
        )
      );
      if (customerDetails?.customer?._id === cust._id) {
        setCustomerDetails((prev) =>
          prev
            ? {
                ...prev,
                customer: {
                  ...prev.customer,
                  status: updated.status,
                  is_active: updated.is_active
                }
              }
            : prev
        );
      }
      setSuccessMessage(res.message || 'Customer status updated');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to update customer status');
    }
  };

  const openDetailsModal = async (cust) => {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setDetailsError('');
    setDetailAddEcOpen(false);
    setDetailEcForm({ full_name: '', mobile_number: '', relationship: 'Friend' });
    setCustomerDetails(null);
    try {
      const res = await adminApi.users.getCustomerDetails(cust._id);
      setCustomerDetails(res.data);
    } catch (err) {
      setDetailsError(err.message || 'Failed to load customer details');
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleDetailAddEmergencyContact = async (e) => {
    e.preventDefault();
    const custId = customerDetails?.customer?._id;
    if (!custId) return;
    setDetailEcBusy(true);
    setDetailsError('');
    try {
      const res = await adminApi.users.addCustomerEmergencyContact(custId, detailEcForm);
      setCustomerDetails((prev) =>
        prev
          ? {
              ...prev,
              emergencyContacts: [...(prev.emergencyContacts || []), res.data]
            }
          : prev
      );
      setCustomers((prev) =>
        prev.map((c) =>
          c._id === custId ? { ...c, emergencyCount: (c.emergencyCount || 0) + 1 } : c
        )
      );
      setDetailEcForm({ full_name: '', mobile_number: '', relationship: 'Friend' });
      setDetailAddEcOpen(false);
    } catch (err) {
      setDetailsError(err.message || 'Failed to add emergency contact');
    } finally {
      setDetailEcBusy(false);
    }
  };

  const handleDetailDeleteEmergencyContact = async (contactId) => {
    const custId = customerDetails?.customer?._id;
    if (!custId) return;
    setDetailEcBusy(true);
    setDetailsError('');
    try {
      await adminApi.users.deleteCustomerEmergencyContact(custId, contactId);
      setCustomerDetails((prev) =>
        prev
          ? {
              ...prev,
              emergencyContacts: (prev.emergencyContacts || []).filter(
                (ec) => ec._id !== contactId
              )
            }
          : prev
      );
      setCustomers((prev) =>
        prev.map((c) =>
          c._id === custId
            ? { ...c, emergencyCount: Math.max(0, (c.emergencyCount || 1) - 1) }
            : c
        )
      );
    } catch (err) {
      setDetailsError(err.message || 'Failed to remove emergency contact');
    } finally {
      setDetailEcBusy(false);
    }
  };

  const selectedTag =
    verifiedTagObj || availableTags.find((t) => t._id === form.tag_id) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>User Management</span>
            <span>/</span>
            <span>Customer</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Registered Vehicle Owners
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Register and manage vehicle owner accounts with emergency contacts and RideTag QR stickers.
          </p>
        </div>

        <button onClick={openRegisterModal} className="admin-btn-primary self-start sm:self-center">
          <Plus className="w-4 h-4" />
          <span>Register Customer</span>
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
              placeholder="Search by owner, vehicle no, tag ID..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {customers.length} Registered Customers
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Customer Name</th>
                <th className="py-3 px-3">Mobile Number</th>
                <th className="py-3 px-3">Vehicle No</th>
                <th className="py-3 px-3">Model</th>
                <th className="py-3 px-3">Sticker Tag ID</th>
                <th className="py-3 px-3">Subscribed Plan</th>
                <th className="py-3 px-3">Expiry</th>
                <th className="py-3 px-3">Emergency Contacts</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-slate-400">
                    Loading customers...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-slate-400">
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((cust) => {
                  const isActive = cust.status !== 'Blocked';
                  return (
                    <tr
                      key={cust._id}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group"
                    >
                      <td className="py-3 px-3 font-bold font-grotesk text-slate-900 dark:text-white text-sm">
                        {cust.name}
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {cust.phone}
                      </td>

                      <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">
                        {cust.vehicleNo}
                      </td>

                      <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                        {cust.vehicleModel}
                      </td>

                      <td className="py-3 px-3">
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900/40">
                          {cust.tagId}
                        </span>
                      </td>

                      <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200">
                        {cust.plan}
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                        {cust.expiryDate}
                      </td>

                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium font-mono">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <span>{cust.emergencyCount} configured</span>
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk border ${
                            isActive
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                          }`}
                        >
                          {cust.status}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleToggleStatus(cust)}
                            title={isActive ? 'Block Customer' : 'Unblock Customer'}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-grotesk inline-flex items-center gap-1 border transition ${
                              isActive
                                ? 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
                                : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
                            }`}
                          >
                            {isActive ? (
                              <>
                                <Ban className="w-3 h-3" />
                                <span>Block</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="w-3 h-3" />
                                <span>Unblock</span>
                              </>
                            )}
                          </button>

                          <button
                            onClick={() => openLinkQrModal(cust)}
                            title="Scan / Link QR Sticker"
                            className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => openDetailsModal(cust)}
                            title="View Customer Details"
                            className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Register Customer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between sticky top-0 bg-white dark:bg-[#121622] z-10">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                  Register New Customer
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} className="p-4 sm:p-5 space-y-5">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {modalError}
                </div>
              )}

              {/* Step 1: Scan or Select QR Sticker */}
              <div className="space-y-2.5">
                <QrScannerInput
                  availableTags={availableTags}
                  selectedTag={selectedTag}
                  optionalLabel
                  onSelectTag={(tag) => {
                    setVerifiedTagObj(tag);
                    setForm((prev) => ({
                      ...prev,
                      tag_id: tag?._id || '',
                      markTagPaid: false,
                      activateTag: false
                    }));
                  }}
                />

                {form.tag_id && (
                  <div className="flex flex-wrap gap-4 px-1">
                    {!selectedTag?.isPaid && (
                      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.markTagPaid}
                          onChange={(e) => setForm({ ...form, markTagPaid: e.target.checked })}
                          className="rounded border-slate-300 text-blue-600"
                        />
                        <span>Customer Paid for this QR (Mark PAID)</span>
                      </label>
                    )}
                    {canActivateTag && (
                      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.activateTag}
                          disabled={!selectedTag?.isPaid && !form.markTagPaid}
                          onChange={(e) => setForm({ ...form, activateTag: e.target.checked })}
                          className="rounded border-slate-300 text-emerald-600 disabled:opacity-40"
                        />
                        <span>Activate QR immediately (requires PAID status)</span>
                      </label>
                    )}
                  </div>
                )}

                {form.tag_id && roleKey === 'seller' && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium px-1">
                    Note: Linked PAID QR stickers attached to a vehicle appear Active; unpaid QR stickers stay Deactive until verified and activated.
                  </p>
                )}
              </div>

              {/* Customer Details */}
              <div className="space-y-3">
                <div className="text-[11px] font-bold font-grotesk uppercase tracking-wider text-slate-400">
                  Customer Details
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Mobile Number *
                    </label>
                    <input
                      type="text"
                      value={form.mobile_number}
                      onChange={(e) => setForm({ ...form, mobile_number: e.target.value })}
                      placeholder="e.g. 9876543210"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="customer@email.com"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      City & Blood Group
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        placeholder="City"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={form.blood_group}
                        onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                        placeholder="e.g. O+"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Vehicle Details */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#1e2436]">
                <div className="text-[11px] font-bold font-grotesk uppercase tracking-wider text-slate-400">
                  Vehicle Details (Optional)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Vehicle Number
                    </label>
                    <input
                      type="text"
                      value={form.vehicle_number}
                      onChange={(e) =>
                        setForm({ ...form, vehicle_number: e.target.value.toUpperCase() })
                      }
                      placeholder="MH12AB1234"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Vehicle Type
                    </label>
                    <select
                      value={form.vehicle_type}
                      onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                    >
                      <option value="Car">Car</option>
                      <option value="Bike">Bike</option>
                      <option value="Scooter">Scooter</option>
                      <option value="SUV">SUV</option>
                      <option value="Auto">Auto</option>
                      <option value="Commercial">Commercial</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Model
                    </label>
                    <input
                      type="text"
                      value={form.vehicle_model}
                      onChange={(e) => setForm({ ...form, vehicle_model: e.target.value })}
                      placeholder="e.g. Swift / Activa"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Emergency Contacts (Up to 3) */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#1e2436]">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-bold font-grotesk uppercase tracking-wider text-slate-400">
                    Emergency Contacts ({form.emergency_contacts.length}/3 Optional)
                  </div>
                  {form.emergency_contacts.length < 3 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          emergency_contacts: [
                            ...prev.emergency_contacts,
                            emptyEmergencyContact()
                          ]
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-bold font-grotesk text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Contact</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {form.emergency_contacts.map((ec, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-slate-200/80 dark:border-[#1e2436] bg-slate-50/50 dark:bg-[#141824] space-y-2"
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                        <span>
                          Contact #{idx + 1} {idx === 0 ? '(Primary)' : ''}
                        </span>
                        {form.emergency_contacts.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                emergency_contacts: prev.emergency_contacts.filter(
                                  (_, i) => i !== idx
                                )
                              }))
                            }
                            className="text-rose-500 hover:text-rose-600 inline-flex items-center gap-0.5"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={ec.full_name}
                          onChange={(e) => {
                            const next = [...form.emergency_contacts];
                            next[idx] = { ...next[idx], full_name: e.target.value };
                            setForm({ ...form, emergency_contacts: next });
                          }}
                          placeholder="Contact name"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={ec.mobile_number}
                          onChange={(e) => {
                            const next = [...form.emergency_contacts];
                            next[idx] = { ...next[idx], mobile_number: e.target.value };
                            setForm({ ...form, emergency_contacts: next });
                          }}
                          placeholder="9876543211"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono"
                        />
                        <select
                          value={ec.relationship}
                          onChange={(e) => {
                            const next = [...form.emergency_contacts];
                            next[idx] = { ...next[idx], relationship: e.target.value };
                            setForm({ ...form, emergency_contacts: next });
                          }}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                        >
                          {EMERGENCY_RELATIONS.map((rel) => (
                            <option key={rel} value={rel}>
                              {rel}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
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
                  disabled={submitting}
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk disabled:opacity-60"
                >
                  {submitting ? 'Registering...' : 'Register Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link / Scan QR Modal for Existing Customer */}
      {linkModalCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                  Scan / Link QR Sticker
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Customer: {linkModalCustomer.name} ({linkModalCustomer.phone})
                </p>
              </div>
              <button
                onClick={() => setLinkModalCustomer(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleLinkQrSubmit} className="p-4 sm:p-5 space-y-4">
              {linkError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {linkError}
                </div>
              )}

              <QrScannerInput
                availableTags={availableTags}
                selectedTag={linkTagObj}
                onSelectTag={(tag) => {
                  setLinkTagObj(tag);
                  setLinkMarkPaid(false);
                  setLinkActivate(false);
                }}
              />

              {linkTagObj && (
                <div className="flex flex-wrap gap-4 px-1">
                  {!linkTagObj.isPaid && (
                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={linkMarkPaid}
                        onChange={(e) => setLinkMarkPaid(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span>Customer Paid for this QR (Mark PAID)</span>
                    </label>
                  )}
                  {canActivateTag && (
                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={linkActivate}
                        disabled={!linkTagObj.isPaid && !linkMarkPaid}
                        onChange={(e) => setLinkActivate(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600 disabled:opacity-40"
                      />
                      <span>Activate QR immediately</span>
                    </label>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Vehicle No. (Optional)
                  </label>
                  <input
                    type="text"
                    value={linkVehicleNumber}
                    onChange={(e) => setLinkVehicleNumber(e.target.value.toUpperCase())}
                    placeholder="MH12AB1234"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Type
                  </label>
                  <select
                    value={linkVehicleType}
                    onChange={(e) => setLinkVehicleType(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  >
                    <option value="Car">Car</option>
                    <option value="Bike">Bike</option>
                    <option value="Scooter">Scooter</option>
                    <option value="SUV">SUV</option>
                    <option value="Auto">Auto</option>
                    <option value="Commercial">Commercial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Model
                  </label>
                  <input
                    type="text"
                    value={linkVehicleModel}
                    onChange={(e) => setLinkVehicleModel(e.target.value)}
                    placeholder="Swift / Activa"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setLinkModalCustomer(null)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={linkSubmitting || !linkTagObj}
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk disabled:opacity-60"
                >
                  {linkSubmitting ? 'Linking...' : 'Link & Save QR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Eye Button: Customer Full Details Modal */}
      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider font-grotesk text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-900/40">
                    {customerDetails?.customer?.id || 'Customer Dossier'}
                  </span>
                  {customerDetails?.customer && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk border ${
                        customerDetails.customer.is_active
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                          : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800'
                      }`}
                    >
                      {customerDetails.customer.status}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-extrabold font-grotesk text-slate-900 dark:text-white mt-1">
                  {customerDetails?.customer?.name || 'Loading Customer Details...'}
                </h3>
                {customerDetails?.customer && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {customerDetails.customer.phone} • {customerDetails.customer.email} • Joined:{' '}
                    {customerDetails.customer.joinedDate}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {customerDetails?.customer && (
                  <button
                    onClick={() => handleToggleStatus(customerDetails.customer)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold font-grotesk inline-flex items-center gap-1.5 border transition ${
                      customerDetails.customer.is_active
                        ? 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100'
                        : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100'
                    }`}
                  >
                    {customerDetails.customer.is_active ? (
                      <>
                        <Ban className="w-3.5 h-3.5" />
                        <span>Block Customer</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Unblock Customer</span>
                      </>
                    )}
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

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
              {detailsError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                  {detailsError}
                </div>
              )}

              {detailsLoading || !customerDetails ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Loading customer profile, vehicles, QR tags & emergency contacts...
                </div>
              ) : (
                <>
                  {/* Profile Summary Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/70 dark:bg-[#151926]">
                      <div className="text-[10px] font-bold uppercase text-slate-400">City / State</div>
                      <div className="font-bold text-slate-900 dark:text-white mt-1">
                        {customerDetails.customer.city}
                        {customerDetails.customer.state !== '—'
                          ? `, ${customerDetails.customer.state}`
                          : ''}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/70 dark:bg-[#151926]">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Blood Group</div>
                      <div className="font-bold text-rose-600 dark:text-rose-400 mt-1">
                        {customerDetails.customer.bloodGroup}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/70 dark:bg-[#151926]">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Registered By</div>
                      <div className="font-bold text-slate-900 dark:text-white mt-1">
                        {customerDetails.customer.registeredBy}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/70 dark:bg-[#151926]">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Address</div>
                      <div className="font-medium text-slate-700 dark:text-slate-300 mt-1 truncate">
                        {customerDetails.customer.address}
                      </div>
                    </div>
                  </div>

                  {/* Linked Vehicles & QR Tags */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border border-slate-200 dark:border-[#1e2436] rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold font-grotesk uppercase tracking-wider text-slate-500">
                        <Car className="w-4 h-4 text-blue-600" />
                        <span>Vehicles ({customerDetails.vehicles.length})</span>
                      </div>
                      {customerDetails.vehicles.length === 0 ? (
                        <p className="text-xs text-slate-400">No vehicles linked yet.</p>
                      ) : (
                        <div className="space-y-2">
                          {customerDetails.vehicles.map((v) => (
                            <div
                              key={v._id}
                              className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#151926] border border-slate-200 dark:border-[#22293e] flex items-center justify-between text-xs"
                            >
                              <div>
                                <div className="font-mono font-bold text-slate-900 dark:text-white">
                                  {v.vehicleNumber}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {v.vehicleType} • {v.vehicleModel}
                                </div>
                              </div>
                              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                {v.tagCode}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="border border-slate-200 dark:border-[#1e2436] rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold font-grotesk uppercase tracking-wider text-slate-500">
                          <Phone className="w-4 h-4 text-emerald-600" />
                          <span>Emergency Contacts ({customerDetails.emergencyContacts.length}/3)</span>
                        </div>
                        {customerDetails.emergencyContacts.length < 3 && (
                          <button
                            type="button"
                            onClick={() => setDetailAddEcOpen((v) => !v)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold font-grotesk text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{detailAddEcOpen ? 'Close' : 'Add Contact'}</span>
                          </button>
                        )}
                      </div>

                      {detailAddEcOpen && customerDetails.emergencyContacts.length < 3 && (
                        <form
                          onSubmit={handleDetailAddEmergencyContact}
                          className="p-2.5 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/50 space-y-2"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={detailEcForm.full_name}
                              onChange={(e) =>
                                setDetailEcForm({ ...detailEcForm, full_name: e.target.value })
                              }
                              placeholder="Name *"
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                              required
                            />
                            <input
                              type="text"
                              value={detailEcForm.mobile_number}
                              onChange={(e) =>
                                setDetailEcForm({ ...detailEcForm, mobile_number: e.target.value })
                              }
                              placeholder="Mobile *"
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono"
                              required
                            />
                            <select
                              value={detailEcForm.relationship}
                              onChange={(e) =>
                                setDetailEcForm({ ...detailEcForm, relationship: e.target.value })
                              }
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                            >
                              {EMERGENCY_RELATIONS.map((rel) => (
                                <option key={rel} value={rel}>
                                  {rel}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              disabled={detailEcBusy}
                              className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold font-grotesk disabled:opacity-50"
                            >
                              {detailEcBusy ? 'Saving...' : 'Save Contact'}
                            </button>
                          </div>
                        </form>
                      )}

                      {customerDetails.emergencyContacts.length === 0 ? (
                        <p className="text-xs text-slate-400">No emergency contacts added.</p>
                      ) : (
                        <div className="space-y-2">
                          {customerDetails.emergencyContacts.map((ec) => (
                            <div
                              key={ec._id}
                              className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#151926] border border-slate-200 dark:border-[#22293e] flex items-center justify-between text-xs gap-2"
                            >
                              <div>
                                <div className="font-bold text-slate-900 dark:text-white">
                                  {ec.name}{' '}
                                  {ec.isPrimary && (
                                    <span className="text-[10px] text-blue-600 font-semibold">
                                      (Primary)
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400">{ec.relationship}</div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-slate-700 dark:text-slate-300">
                                  {ec.phone}
                                </span>
                                <button
                                  type="button"
                                  disabled={detailEcBusy}
                                  onClick={() => handleDetailDeleteEmergencyContact(ec._id)}
                                  title="Remove contact"
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Linked QR Stickers */}
                  <div className="border border-slate-200 dark:border-[#1e2436] rounded-xl overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#141824] border-b border-slate-200 dark:border-[#1e2436] flex items-center gap-2 text-xs font-bold font-grotesk uppercase tracking-wider text-slate-500">
                      <QrCode className="w-4 h-4 text-blue-600" />
                      <span>Linked QR Stickers ({customerDetails.qrTags.length})</span>
                    </div>
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[10px] font-bold uppercase text-slate-400">
                          <th className="py-2 px-3">Tag Code</th>
                          <th className="py-2 px-3">Seller</th>
                          <th className="py-2 px-3">Payment</th>
                          <th className="py-2 px-3">QR Status</th>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3 text-right">Scans</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
                        {customerDetails.qrTags.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-4 text-center text-slate-400">
                              No QR tags linked to this customer.
                            </td>
                          </tr>
                        ) : (
                          customerDetails.qrTags.map((t) => (
                            <tr key={t._id}>
                              <td className="py-2 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                                {t.tagCode}
                              </td>
                              <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                                {t.sellerName}
                              </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    t.isPaid
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                                  }`}
                                >
                                  {t.paymentStatus}
                                </span>
                              </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    t.activeStatus === 'Active'
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                                  }`}
                                >
                                  {t.activeStatus}
                                </span>
                              </td>
                              <td className="py-2 px-3 font-mono text-slate-500">
                                {t.activatedAt}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold">
                                {t.totalScans}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Recent Scans */}
                  {customerDetails.recentScans.length > 0 && (
                    <div className="border border-slate-200 dark:border-[#1e2436] rounded-xl overflow-hidden">
                      <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-[#141824] border-b border-slate-200 dark:border-[#1e2436] flex items-center gap-2 text-xs font-bold font-grotesk uppercase tracking-wider text-slate-500">
                        <ScanLine className="w-4 h-4 text-blue-600" />
                        <span>Recent Scan Activity ({customerDetails.recentScans.length})</span>
                      </div>
                      <div className="divide-y divide-slate-100 dark:divide-[#1a2030]">
                        {customerDetails.recentScans.map((sc) => (
                          <div
                            key={sc._id}
                            className="px-3.5 py-2 flex items-center justify-between text-xs"
                          >
                            <div>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {sc.tagCode}
                              </span>{' '}
                              — <span className="text-slate-600 dark:text-slate-300">{sc.reason}</span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {sc.location} • {sc.scannedAt}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
