import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Clock,
  CheckCircle2,
  X,
  QrCode
} from 'lucide-react';
import { adminApi } from '../../services/api';

export default function PricingView() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);

  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formBadge, setFormBadge] = useState('');
  const [formPrice, setFormPrice] = useState(299);
  const [formMrp, setFormMrp] = useState(499);
  const [formDurationMonths, setFormDurationMonths] = useState(12);
  const [formDurationLabel, setFormDurationLabel] = useState('1 Year (365 Days)');
  const [formQrCount, setFormQrCount] = useState(1);
  const [formIsPopular, setFormIsPopular] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const fetchPlans = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.plans.list();
      setPlans(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load pricing plans');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const handleOpenCreate = () => {
    setEditingPlan(null);
    setFormName('');
    setFormCode('');
    setFormBadge('');
    setFormPrice(299);
    setFormMrp(499);
    setFormDurationMonths(12);
    setFormDurationLabel('1 Year (365 Days)');
    setFormQrCount(1);
    setFormIsPopular(false);
    setModalOpen(true);
  };

  const handleOpenEdit = (plan) => {
    setEditingPlan(plan);
    setFormName(plan.name);
    setFormCode(plan.code);
    setFormBadge(plan.badge || '');
    setFormPrice(plan.price);
    setFormMrp(plan.mrp);
    setFormDurationMonths(plan.durationMonths);
    setFormDurationLabel(plan.durationLabel);
    setFormQrCount(plan.qrCount || 1);
    setFormIsPopular(plan.isPopular);
    setModalOpen(true);
  };

  const handleToggleStatus = async (id) => {
    try {
      const res = await adminApi.plans.toggle(id);
      setPlans((prev) => prev.map((p) => (p.id === id ? res.data : p)));
    } catch (err) {
      setError(err.message || 'Failed to toggle plan status');
    }
  };

  const handleDeletePlan = async (id) => {
    if (!confirm('Are you sure you want to remove this pricing plan?')) return;
    try {
      await adminApi.plans.remove(id);
      setPlans((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete plan');
    }
  };

  const handleSubmitPlan = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      name: formName,
      code: formCode || `PLAN-${formDurationMonths}M`,
      badge: formBadge,
      price: Number(formPrice),
      mrp: Number(formMrp),
      durationMonths: Number(formDurationMonths),
      durationLabel: formDurationLabel,
      qrCount: Number(formQrCount),
      isPopular: formIsPopular
    };

    try {
      if (editingPlan) {
        await adminApi.plans.update(editingPlan.id, payload);
        setSuccessMessage('Plan updated successfully!');
      } else {
        await adminApi.plans.create(payload);
        setSuccessMessage('New pricing plan created successfully!');
      }
      await fetchPlans();
      setModalOpen(false);
      setTimeout(() => setSuccessMessage(''), 3500);
    } catch (err) {
      setError(err.message || 'Failed to save plan');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Master Management</span>
            <span>/</span>
            <span>Pricing</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Pricing & Plans Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage individual, combo (Couple & Family), and replacement QR protection rates.
          </p>
        </div>

        <button onClick={handleOpenCreate} className="admin-btn-primary self-start sm:self-center">
          <Plus className="w-4 h-4" />
          <span>Add New Plan</span>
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

      <div>
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
              Configured Protection Plans
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live pricing options offered for single vehicles and combo multi-vehicle packs
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
            {plans.filter((p) => p.isActive).length} Active Plans
          </span>
        </div>

        {loading ? (
          <div className="admin-card p-8 text-center text-xs text-slate-400">Loading plans...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {plans.map((plan) => {
              const discountPercent =
                plan.mrp > plan.price
                  ? Math.round(((plan.mrp - plan.price) / plan.mrp) * 100)
                  : 0;

              return (
                <div
                  key={plan.id}
                  className={`admin-card p-5 flex flex-col justify-between relative transition-all duration-200 ${
                    plan.isPopular
                      ? 'border-2 border-blue-600 dark:border-blue-500 shadow-md ring-2 ring-blue-500/10'
                      : 'border border-slate-200 dark:border-[#1e2436]'
                  } ${!plan.isActive ? 'opacity-60 bg-slate-50 dark:bg-[#0f131d]' : ''}`}
                >
                  {plan.badge && (
                    <div className="absolute -top-3 right-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider font-grotesk shadow-xs ${
                          plan.isPopular
                            ? 'bg-blue-600 text-white'
                            : plan.qrCount > 1
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        }`}
                      >
                        {plan.badge}
                      </span>
                    </div>
                  )}

                  <div>
                    <div className="mb-2">
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                        {plan.code}
                      </span>
                      <h4 className="text-base font-extrabold font-grotesk text-slate-900 dark:text-white mt-0.5 leading-snug">
                        {plan.name}
                      </h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mb-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-bold font-grotesk bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        <QrCode className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        <span>{plan.qrCount} {plan.qrCount === 1 ? 'QR Sticker' : 'QR Stickers'}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#161c2b] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#1e2436]">
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span>{plan.durationLabel}</span>
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2 mb-4 pb-2">
                      <div className="flex items-baseline text-slate-900 dark:text-white font-grotesk font-black text-3xl">
                        <span className="text-lg font-bold mr-0.5">₹</span>
                        <span>{plan.price}</span>
                      </div>

                      {plan.mrp > plan.price && (
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-slate-400 line-through">₹{plan.mrp}</span>
                          <span className="font-bold font-grotesk text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded text-[10px]">
                            {discountPercent}% OFF
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-[#1c2234] flex items-center justify-between">
                    <button
                      onClick={() => handleToggleStatus(plan.id)}
                      className="flex items-center gap-1.5 text-xs font-grotesk font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      {plan.isActive ? (
                        <>
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          <span>Active</span>
                        </>
                      ) : (
                        <>
                          <span className="w-2 h-2 rounded-full bg-slate-400" />
                          <span>Paused</span>
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(plan)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                        title="Edit Plan"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeletePlan(plan.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                        title="Delete Plan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Plans Master Table */}
      <div className="admin-card p-5 space-y-4">
        <div className="border-b border-slate-200 dark:border-[#1e2436] pb-3.5">
          <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
            Plans Summary & Rule Ledger
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Quick tabular reference of durations, included QR stickers, pricing, and active status
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Plan Name & Code</th>
                <th className="py-3 px-3 text-center">QR Stickers</th>
                <th className="py-3 px-3">Validity</th>
                <th className="py-3 px-3">Selling Price</th>
                <th className="py-3 px-3">MRP</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {plans.map((plan) => (
                <tr key={plan.id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                  <td className="py-3 px-3">
                    <div className="font-bold font-grotesk text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{plan.name}</span>
                      {plan.isPopular && (
                        <span className="text-[10px] font-bold uppercase text-blue-600 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.2 rounded">
                          Popular
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">{plan.code}</div>
                  </td>

                  <td className="py-3 px-3 text-center">
                    <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold font-mono bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40">
                      {plan.qrCount} {plan.qrCount === 1 ? 'QR' : 'QRs'}
                    </span>
                  </td>

                  <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">{plan.durationLabel}</td>
                  <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white">₹{plan.price}</td>
                  <td className="py-3 px-3 font-mono text-slate-400">₹{plan.mrp}</td>

                  <td className="py-3 px-3">
                    <button
                      onClick={() => handleToggleStatus(plan.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk transition cursor-pointer ${
                        plan.isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-100 dark:bg-[#1a2030] text-slate-500 border border-slate-200 dark:border-[#263048]'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${plan.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      <span>{plan.isActive ? 'Active' : 'Paused'}</span>
                    </button>
                  </td>

                  <td className="py-3 px-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleOpenEdit(plan)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                        title="Edit Plan"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeletePlan(plan.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                        title="Delete Plan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Plan Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                  {editingPlan ? 'Edit Pricing Plan' : 'Create New Pricing Plan'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {editingPlan
                    ? `Update rate and duration for ${editingPlan.code}`
                    : 'Configure new package, included QR count, and duration'}
                </p>
              </div>

              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitPlan} className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Plan Name
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Couple Combo Pack"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-sans shadow-2xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Plan Code / SKU
                  </label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                    placeholder="e.g. PLAN-COUPLE"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Included QR Stickers
                  </label>
                  <select
                    value={formQrCount}
                    onChange={(e) => setFormQrCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs font-bold font-grotesk"
                  >
                    <option value={1}>1 QR Sticker (Individual)</option>
                    <option value={2}>2 QR Stickers (Couple Pack)</option>
                    <option value={4}>4 QR Stickers (Family Pack)</option>
                    <option value={6}>6 QR Stickers (Fleet Pack)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Validity Duration
                  </label>
                  <select
                    value={formDurationMonths}
                    onChange={(e) => {
                      const m = Number(e.target.value);
                      setFormDurationMonths(m);
                      if (m === 1) setFormDurationLabel('1 Month (30 Days)');
                      else if (m === 12) setFormDurationLabel('1 Year (365 Days)');
                      else if (m === 24) setFormDurationLabel('2 Years (730 Days)');
                      else if (m === 0) setFormDurationLabel('Replacement / Existing');
                      else setFormDurationLabel(`${m} Months`);
                    }}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  >
                    <option value={1}>1 Month (Monthly Plan)</option>
                    <option value={12}>1 Year (365 Days)</option>
                    <option value={24}>2 Years (730 Days)</option>
                    <option value={0}>Replacement (Existing Validity)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Selling Price (₹ INR)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-sm font-bold text-slate-400">₹</span>
                    <input
                      type="number"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder="299"
                      className="w-full pl-8 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Original MRP (₹ INR)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-sm font-bold text-slate-400">₹</span>
                    <input
                      type="number"
                      value={formMrp}
                      onChange={(e) => setFormMrp(e.target.value)}
                      placeholder="499"
                      className="w-full pl-8 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Badge Label (Optional)
                  </label>
                  <input
                    type="text"
                    value={formBadge}
                    onChange={(e) => setFormBadge(e.target.value)}
                    placeholder="e.g. 2 QR Tags, Family, Popular"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                <div className="flex items-center">
                  <label className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-slate-50/60 dark:bg-[#151926] cursor-pointer w-full mt-4">
                    <input
                      type="checkbox"
                      checked={formIsPopular}
                      onChange={(e) => setFormIsPopular(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
                    />
                    <div className="text-xs">
                      <span className="font-bold font-grotesk text-slate-900 dark:text-white block">
                        Mark as Popular Plan
                      </span>
                    </div>
                  </label>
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
                  {editingPlan ? 'Save Changes' : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
