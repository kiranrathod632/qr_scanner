import React, { useState, useEffect, useCallback } from 'react';
import { Car, Bike, Truck, Search } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function AllVehiclesView() {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchVehicles = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.vehicles.list({
        type: typeFilter,
        search: searchTerm
      });
      setVehicles(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load vehicles');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, searchTerm]);

  useEffect(() => {
    const timer = setTimeout(fetchVehicles, 200);
    return () => clearTimeout(timer);
  }, [fetchVehicles]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Vehicle Management</span>
            <span>/</span>
            <span>All Vehicles</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Registered Vehicles Registry
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Master database of all automobiles linked to active RideTag stickers with owner contact profiles.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="admin-card p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-[#161c2b] rounded-xl border border-slate-200 dark:border-[#22293e] text-xs font-bold font-grotesk">
            {[
              { key: 'all', label: 'All Vehicles' },
              { key: 'car', label: 'Cars (4W)' },
              { key: 'bike', label: 'Bikes (2W)' },
              { key: 'commercial', label: 'Commercial' }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setTypeFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg transition ${
                  typeFilter === tab.key
                    ? 'bg-white dark:bg-[#20273c] text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search vehicle number, model, owner..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Vehicle Number</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Make & Model</th>
                <th className="py-3 px-3">Linked Sticker ID</th>
                <th className="py-3 px-3">Owner Name</th>
                <th className="py-3 px-3">Owner Phone</th>
                <th className="py-3 px-3">Registered On</th>
                <th className="py-3 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    Loading vehicles...
                  </td>
                </tr>
              ) : vehicles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-400">
                    No vehicles found.
                  </td>
                </tr>
              ) : (
                vehicles.map((veh) => (
                  <tr key={veh._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white text-sm">
                      {veh.vehicleNo}
                    </td>

                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk bg-slate-100 dark:bg-[#161c2b] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#1e2436]">
                        {veh.type === 'car' ? (
                          <Car className="w-3 h-3 text-blue-600" />
                        ) : veh.type === 'bike' ? (
                          <Bike className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Truck className="w-3 h-3 text-amber-600" />
                        )}
                        <span>{veh.typeLabel}</span>
                      </span>
                    </td>

                    <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200">
                      {veh.brand} {veh.model}
                    </td>

                    <td className="py-3 px-3">
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900/40">
                        {veh.tagId}
                      </span>
                    </td>

                    <td className="py-3 px-3 font-bold text-slate-800 dark:text-slate-200">
                      {veh.ownerName}
                    </td>

                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {veh.ownerPhone}
                    </td>

                    <td className="py-3 px-3 text-slate-500 font-mono">{veh.registeredDate}</td>

                    <td className="py-3 px-3">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        {veh.status}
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
