import React, { useState, useEffect } from 'react';
import { Save, CheckCircle2, X } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function GeneralSettingsView() {
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');

  const [platformName, setPlatformName] = useState('RideTag');
  const [tagline, setTagline] = useState('Smart Vehicle Protection & Emergency QR Platform');
  const [supportEmail, setSupportEmail] = useState('support@ridetag.in');
  const [helplinePhone, setHelplinePhone] = useState('+91 80000 12345');
  const [websiteUrl, setWebsiteUrl] = useState('https://ridetag.in');
  const [companyAddress, setCompanyAddress] = useState('');
  const [commissionRatePerTag, setCommissionRatePerTag] = useState(30);

  useEffect(() => {
    adminApi.settings
      .getGeneral()
      .then((res) => {
        const d = res.data || {};
        setPlatformName(d.platformName || 'RideTag');
        setTagline(d.tagline || '');
        setSupportEmail(d.supportEmail || '');
        setHelplinePhone(d.helplinePhone || '');
        setWebsiteUrl(d.websiteUrl || 'https://ridetag.in');
        setCompanyAddress(d.companyAddress || '');
        setCommissionRatePerTag(d.commissionRatePerTag ?? 30);
      })
      .catch((err) => setError(err.message || 'Failed to load general settings'));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await adminApi.settings.updateGeneral({
        platformName,
        tagline,
        supportEmail,
        helplinePhone,
        websiteUrl,
        companyAddress,
        commissionRatePerTag: Number(commissionRatePerTag)
      });
      setSuccessMsg(res.message || 'General system settings saved successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save general settings');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>System Settings</span>
            <span>/</span>
            <span>General</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            General System Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Branding, public customer support helplines, and corporate organization information.
          </p>
        </div>

        <button onClick={handleSave} className="admin-btn-primary self-start sm:self-center">
          <Save className="w-4 h-4" />
          <span>Save Changes</span>
        </button>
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

      <form onSubmit={handleSave} className="admin-card p-5 space-y-4 max-w-3xl">
        <div className="border-b border-slate-200 dark:border-[#1e2436] pb-3">
          <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
            Brand Identity & Public Contact Info
          </h3>
          <p className="text-xs text-slate-500">
            Displayed on public scanner landing pages and customer receipts
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Platform Brand Name
            </label>
            <input
              type="text"
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs font-bold font-grotesk"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Brand Tagline
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Support Email
            </label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Customer Helpline
            </label>
            <input
              type="text"
              value={helplinePhone}
              onChange={(e) => setHelplinePhone(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Public Website URL
            </label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Seller Commission Per Tag (₹)
            </label>
            <input
              type="number"
              value={commissionRatePerTag}
              onChange={(e) => setCommissionRatePerTag(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
            Registered Corporate Office Address
          </label>
          <textarea
            rows={2}
            value={companyAddress}
            onChange={(e) => setCompanyAddress(e.target.value)}
            className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs font-sans"
          />
        </div>

        <div className="pt-2">
          <button type="submit" className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk">
            Save Configuration
          </button>
        </div>
      </form>
    </div>
  );
}
