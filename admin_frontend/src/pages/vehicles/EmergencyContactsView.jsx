import React, { useState, useEffect, useCallback } from 'react';
import { Search, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function EmergencyContactsView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchContacts = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.vehicles.listEmergencyContacts({ search: searchTerm });
      setContacts(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load emergency contacts');
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(fetchContacts, 200);
    return () => clearTimeout(timer);
  }, [fetchContacts]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Vehicle Management</span>
            <span>/</span>
            <span>Emergency Contacts</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Emergency Contacts Registry
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Primary and secondary next-of-kin contact numbers triggered during serious road accidents or emergency towing.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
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
              placeholder="Search vehicle number, owner, kin..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>

          <span className="text-xs font-mono font-bold text-slate-400">
            {contacts.length} Configured Vehicles
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Vehicle No</th>
                <th className="py-3 px-3">Tag ID</th>
                <th className="py-3 px-3">Registered Owner</th>
                <th className="py-3 px-3">Primary Kin</th>
                <th className="py-3 px-3">Primary Phone</th>
                <th className="py-3 px-3">Secondary Kin</th>
                <th className="py-3 px-3">Secondary Phone</th>
                <th className="py-3 px-3">3rd Kin</th>
                <th className="py-3 px-3">3rd Phone</th>
                <th className="py-3 px-3 text-center">Blood Group</th>
                <th className="py-3 px-3">SOS Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-6 text-center text-slate-400">
                    Loading emergency contacts...
                  </td>
                </tr>
              ) : contacts.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-6 text-center text-slate-400">
                    No emergency contacts found.
                  </td>
                </tr>
              ) : (
                contacts.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white text-sm">
                      {c.vehicleNo}
                    </td>

                    <td className="py-3 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {c.tagId}
                    </td>

                    <td className="py-3 px-3 font-bold font-grotesk text-slate-800 dark:text-slate-200">
                      {c.ownerName}
                    </td>

                    <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200">
                      {c.primaryContact.name}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {c.primaryContact.phone}
                    </td>

                    <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200">
                      {c.secondaryContact.name}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {c.secondaryContact.phone}
                    </td>

                    <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200">
                      {c.tertiaryContact?.name || 'Not configured'}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {c.tertiaryContact?.phone || '—'}
                    </td>

                    <td className="py-3 px-3 text-center font-mono font-bold text-rose-600 dark:text-rose-400">
                      {c.bloodGroup}
                    </td>

                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{c.verified ? 'Verified Active' : 'Pending'}</span>
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
