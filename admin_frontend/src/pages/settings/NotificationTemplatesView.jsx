import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function NotificationTemplatesView() {
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');
  const [templates, setTemplates] = useState([]);
  const [editingTpl, setEditingTpl] = useState(null);
  const [formTitle, setFormTitle] = useState('');
  const [formChannel, setFormChannel] = useState('');
  const [formDltId, setFormDltId] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [formStatus, setFormStatus] = useState('Active');

  const fetchTemplates = useCallback(async () => {
    try {
      const res = await adminApi.settings.getTemplates();
      setTemplates(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load templates');
    }
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const openEditModal = (tpl) => {
    setEditingTpl(tpl);
    setFormTitle(tpl.title);
    setFormChannel(tpl.channel);
    setFormDltId(tpl.dltTemplateId);
    setFormMessage(tpl.message);
    setFormStatus(tpl.status);
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!editingTpl) return;
    setError('');
    try {
      const res = await adminApi.settings.updateTemplate(editingTpl._id, {
        title: formTitle,
        channel: formChannel,
        dltTemplateId: formDltId,
        message: formMessage,
        status: formStatus
      });
      setEditingTpl(null);
      setSuccessMsg(res.message || 'Notification template updated successfully!');
      await fetchTemplates();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to update template');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>System Settings</span>
            <span>/</span>
            <span>Notification Templates</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Canned Notification Templates
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Pre-approved DLT SMS and WhatsApp notification templates triggered during scanner events.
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {templates.map((tpl) => (
          <div key={tpl._id} className="admin-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-slate-400 uppercase">
                  {tpl.id} • {tpl.channel}
                </span>
                <h4 className="font-bold font-grotesk text-slate-900 dark:text-white text-base">
                  {tpl.title}
                </h4>
              </div>
              <span className="text-[10px] font-mono font-bold bg-slate-100 dark:bg-[#161c2b] text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded border border-slate-200 dark:border-[#22293e]">
                {tpl.dltTemplateId}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#1e2436] text-xs font-mono text-slate-700 dark:text-slate-300 leading-relaxed">
              &ldquo;{tpl.message}&rdquo;
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="text-emerald-600 font-bold font-grotesk">
                Status: {tpl.status}
              </span>
              <button
                onClick={() => openEditModal(tpl)}
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
              >
                Edit Template Text
              </button>
            </div>
          </div>
        ))}
      </div>

      {editingTpl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                Edit Template ({editingTpl.id})
              </h3>
              <button
                onClick={() => setEditingTpl(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTemplate} className="p-4 sm:p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Template Title
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Channel
                  </label>
                  <input
                    type="text"
                    value={formChannel}
                    onChange={(e) => setFormChannel(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    DLT Template ID
                  </label>
                  <input
                    type="text"
                    value={formDltId}
                    onChange={(e) => setFormDltId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Message Text
                </label>
                <textarea
                  rows={3}
                  value={formMessage}
                  onChange={(e) => setFormMessage(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingTpl(null)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk"
                >
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
