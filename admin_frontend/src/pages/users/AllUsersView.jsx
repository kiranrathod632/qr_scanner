import React, { useState, useEffect, useCallback } from 'react';
import { Search, UserCog, Store, UserCheck, Lock } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function AllUsersView() {
  const [roleFilter, setRoleFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchUsers = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.users.listAll({
        role: roleFilter,
        search: searchTerm
      });
      setUsers(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, searchTerm]);

  useEffect(() => {
    const timer = setTimeout(fetchUsers, 200);
    return () => clearTimeout(timer);
  }, [fetchUsers]);

  const toggleUserStatus = async (user) => {
    try {
      setError('');
      const res = await adminApi.users.toggleStatus(user._id, user.entityType);
      setUsers((prev) =>
        prev.map((u) =>
          u._id === user._id ? { ...u, status: res.data.status } : u
        )
      );
    } catch (err) {
      setError(err.message || 'Failed to update status');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>User Management</span>
            <span>/</span>
            <span>All User</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            User Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Centralized registry of all Seller Admins, Retail Sellers, and Registered Vehicle Owners.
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
              { key: 'all', label: 'All Users' },
              { key: 'seller_admin', label: 'Seller Admins' },
              { key: 'seller', label: 'Sellers' },
              { key: 'customer', label: 'Customers' }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setRoleFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg transition ${
                  roleFilter === tab.key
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
              placeholder="Search by name, phone, shop..."
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">User Profile</th>
                <th className="py-3 px-3">Contact</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Linked Organization / Vehicle</th>
                <th className="py-3 px-3">City</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Loading user directory...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user._id} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold font-grotesk text-xs flex items-center justify-center border border-blue-200 dark:border-blue-900/40">
                          {(user.name || 'US').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold font-grotesk text-slate-900 dark:text-white">
                            {user.name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {user.id}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-mono text-slate-700 dark:text-slate-300 font-medium">
                        {user.phone}
                      </div>
                      <div className="text-[10px] text-slate-400">{user.email}</div>
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase font-grotesk ${
                          user.role === 'seller_admin'
                            ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800'
                            : user.role === 'seller'
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                            : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                        }`}
                      >
                        {user.role === 'seller_admin' ? (
                          <UserCog className="w-3 h-3" />
                        ) : user.role === 'seller' ? (
                          <Store className="w-3 h-3" />
                        ) : (
                          <UserCheck className="w-3 h-3" />
                        )}
                        <span>{user.roleLabel}</span>
                      </span>
                    </td>

                    <td className="py-3 px-3 font-medium text-slate-700 dark:text-slate-300">
                      {user.org}
                    </td>

                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                      {user.city}
                    </td>

                    <td className="py-3 px-3">
                      {user.isSuperAdmin ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>{user.status}</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => toggleUserStatus(user)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider font-grotesk transition cursor-pointer ${
                            user.status === 'Active'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              user.status === 'Active' ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span>{user.status}</span>
                        </button>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right">
                      {user.isSuperAdmin ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                          <Lock className="w-2.5 h-2.5" />
                          Protected
                        </span>
                      ) : (
                        <button
                          onClick={() => toggleUserStatus(user)}
                          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {user.status === 'Active' ? 'Block' : 'Activate'}
                        </button>
                      )}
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
