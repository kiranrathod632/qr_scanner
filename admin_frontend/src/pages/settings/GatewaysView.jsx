import React, { useState, useEffect } from 'react';
import { Save, CheckCircle2, Eye, EyeOff, X } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function GatewaysView() {
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');
  const [showKey, setShowKey] = useState(false);

  const [smsProvider, setSmsProvider] = useState('msg91');
  const [smsAuthKey, setSmsAuthKey] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('RIDETG');

  const [whatsappToken, setWhatsappToken] = useState('');
  const [whatsappPhoneId, setWhatsappPhoneId] = useState('');

  const [paymentProvider, setPaymentProvider] = useState('razorpay');
  const [razorpayKeyId, setRazorpayKeyId] = useState('');
  const [razorpaySecret, setRazorpaySecret] = useState('');

  useEffect(() => {
    adminApi.settings
      .getGateways()
      .then((res) => {
        const d = res.data || {};
        setSmsProvider(d.smsProvider || 'msg91');
        setSmsAuthKey(d.smsAuthKey || '');
        setSmsSenderId(d.smsSenderId || 'RIDETG');
        setWhatsappToken(d.whatsappToken || '');
        setWhatsappPhoneId(d.whatsappPhoneId || '');
        setPaymentProvider(d.paymentProvider || 'razorpay');
        setRazorpayKeyId(d.razorpayKeyId || '');
        setRazorpaySecret(d.razorpaySecret || '');
      })
      .catch((err) => setError(err.message || 'Failed to load gateway credentials'));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await adminApi.settings.updateGateways({
        smsProvider,
        smsAuthKey,
        smsSenderId,
        whatsappToken,
        whatsappPhoneId,
        paymentProvider,
        razorpayKeyId,
        razorpaySecret
      });
      setSuccessMsg(res.message || 'Gateway credentials updated successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save gateway credentials');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>System Settings</span>
            <span>/</span>
            <span>Gateways</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            API & Telephony Gateways
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Configure third-party API credentials for SMS alerts, WhatsApp Business API, and payment processing.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setShowKey((p) => !p)}
            className="admin-btn-secondary text-xs"
          >
            {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>{showKey ? 'Hide Secrets' : 'Show Secrets'}</span>
          </button>
          <button onClick={handleSave} className="admin-btn-primary">
            <Save className="w-4 h-4" />
            <span>Save API Credentials</span>
          </button>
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

      <form onSubmit={handleSave} className="space-y-6">
        <div className="admin-card p-5 space-y-4">
          <div className="border-b border-slate-200 dark:border-[#1e2436] pb-3">
            <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
              SMS Gateway (Emergency & OTP Notifications)
            </h3>
            <p className="text-xs text-slate-500">Delivers priority SMS to vehicle owners upon QR scan</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Provider
              </label>
              <select
                value={smsProvider}
                onChange={(e) => setSmsProvider(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              >
                <option value="msg91">MSG91 Enterprise</option>
                <option value="twilio">Twilio SMS</option>
                <option value="fast2sms">Fast2SMS</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Auth Key / Token
              </label>
              <input
                type={showKey ? 'text' : 'password'}
                value={smsAuthKey}
                onChange={(e) => setSmsAuthKey(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                DLT Approved Sender ID
              </label>
              <input
                type="text"
                value={smsSenderId}
                onChange={(e) => setSmsSenderId(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
            </div>
          </div>
        </div>

        <div className="admin-card p-5 space-y-4">
          <div className="border-b border-slate-200 dark:border-[#1e2436] pb-3">
            <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
              WhatsApp Business API (Meta Cloud API)
            </h3>
            <p className="text-xs text-slate-500">Sends rich interactive parking alerts & image attachments</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Permanent Access Token
              </label>
              <input
                type={showKey ? 'text' : 'password'}
                value={whatsappToken}
                onChange={(e) => setWhatsappToken(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Phone Number ID
              </label>
              <input
                type="text"
                value={whatsappPhoneId}
                onChange={(e) => setWhatsappPhoneId(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
            </div>
          </div>
        </div>

        <div className="admin-card p-5 space-y-4">
          <div className="border-b border-slate-200 dark:border-[#1e2436] pb-3">
            <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
              Payment Gateway (UPI & Subscriptions)
            </h3>
            <p className="text-xs text-slate-500">Processes seller stock purchases and customer renewals</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Payment Provider
              </label>
              <select
                value={paymentProvider}
                onChange={(e) => setPaymentProvider(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              >
                <option value="razorpay">Razorpay Standard</option>
                <option value="cashfree">Cashfree Payments</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Key ID / Client ID
              </label>
              <input
                type="text"
                value={razorpayKeyId}
                onChange={(e) => setRazorpayKeyId(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Key Secret
              </label>
              <input
                type={showKey ? 'text' : 'password'}
                value={razorpaySecret}
                onChange={(e) => setRazorpaySecret(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
