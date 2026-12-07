import React, { useState, useEffect, useCallback } from 'react';
import { Save, CheckCircle2, X, Plus, Trash2, Edit2, Lock } from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function RolePermissionsView() {
  const { refreshProfile } = useAuth();
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modules, setModules] = useState([]);
  const [roles, setRoles] = useState([]);
  const [rolePermissions, setRolePermissions] = useState({});

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');

  const fetchMatrix = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.roles.getMatrix();
      const modList = res.data?.modules || [];
      const roleList = res.data?.roles || [];
      setModules(modList);
      setRoles(roleList);

      const map = {};
      for (const r of roleList) {
        map[r._id] = r.permissions || [];
      }
      setRolePermissions(map);
    } catch (err) {
      setError(err.message || 'Failed to load role matrix');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMatrix();
  }, [fetchMatrix]);

  const togglePermission = (roleId, moduleKey) => {
    setRolePermissions((prev) => {
      const current = prev[roleId] || [];
      const exists = current.includes(moduleKey);
      return {
        ...prev,
        [roleId]: exists ? current.filter((k) => k !== moduleKey) : [...current, moduleKey]
      };
    });
  };

  const handleSaveMatrix = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await adminApi.roles.saveMatrix(rolePermissions);
      await refreshProfile();
      setSuccessMsg(res.message || 'Role permissions matrix saved successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save permission matrix');
    } finally {
      setSaving(false);
    }
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDesc('');
    setRoleModalOpen(true);
  };

  const openEditRole = (role) => {
    setEditingRole(role);
    setRoleName(role.name);
    setRoleDesc(role.description || '');
    setRoleModalOpen(true);
  };

  const handleSubmitRole = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingRole) {
        const res = await adminApi.roles.updateRole(editingRole._id, {
          name: roleName,
          description: roleDesc
        });
        setSuccessMsg(res.message || 'Role updated successfully');
      } else {
        const res = await adminApi.roles.createRole({
          name: roleName,
          description: roleDesc
        });
        setSuccessMsg(res.message || 'Role created successfully');
      }
      setRoleModalOpen(false);
      await fetchMatrix();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save role');
    }
  };

  const handleDeleteRole = async (role) => {
    if (!confirm(`Delete role "${role.name}"?`)) return;
    setError('');
    try {
      const res = await adminApi.roles.deleteRole(role._id);
      setSuccessMsg(res.message || 'Role deleted');
      await fetchMatrix();
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete role');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Roles & Permissions</span>
            <span>/</span>
            <span>Role Permissions</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Access Control & Permissions Matrix
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Create roles and configure fine-grained module permissions for your team and partners.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-center">
          <button onClick={openCreateRole} className="admin-btn-secondary">
            <Plus className="w-4 h-4" />
            <span>Add Role</span>
          </button>
          <button
            onClick={handleSaveMatrix}
            disabled={saving || loading}
            className="admin-btn-primary"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Matrix Changes'}</span>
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

      {/* Configured Roles Strip */}
      <div className="admin-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-grotesk font-extrabold text-sm text-slate-900 dark:text-white">
            Active System Roles ({roles.length})
          </h3>
          <span className="text-[11px] text-slate-400">
            Super Administrator role is protected and cannot be deleted
          </span>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {roles.map((r) => (
            <div
              key={r._id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#22293e] bg-slate-50 dark:bg-[#151926] text-xs"
            >
              <span className="font-bold font-grotesk text-slate-800 dark:text-slate-100">
                {r.name}
              </span>
              {r.isSuperAdmin ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                  <Lock className="w-2.5 h-2.5" />
                  Protected
                </span>
              ) : (
                <div className="flex items-center gap-1 pl-1 border-l border-slate-200 dark:border-[#22293e]">
                  <button
                    onClick={() => openEditRole(r)}
                    className="p-1 text-slate-400 hover:text-blue-600 rounded"
                    title="Edit Role"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => handleDeleteRole(r)}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded"
                    title="Delete Role"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Dynamic Matrix Table */}
      <div className="admin-card p-4 space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">System Module / Capability</th>
                {roles.map((r) => (
                  <th key={r._id} className="py-3 px-3 text-center whitespace-nowrap">
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={Math.max(2, roles.length + 1)} className="py-6 text-center text-slate-400">
                    Loading permission matrix...
                  </td>
                </tr>
              ) : (
                modules.map((m) => (
                  <tr key={m.key} className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group">
                    <td className="py-3 px-3 font-bold font-grotesk text-slate-800 dark:text-slate-200 text-sm">
                      {m.name}
                    </td>

                    {roles.map((r) => (
                      <td key={r._id} className="py-3 px-3 text-center">
                        {r.isSuperAdmin ? (
                          <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 inline-flex items-center justify-center font-bold">
                            ✓
                          </span>
                        ) : (
                          <input
                            type="checkbox"
                            checked={(rolePermissions[r._id] || []).includes(m.key)}
                            onChange={() => togglePermission(r._id, m.key)}
                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
                          />
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Role Modal */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white">
                {editingRole ? 'Edit Role' : 'Create New Role'}
              </h3>
              <button
                onClick={() => setRoleModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRole} className="p-4 sm:p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Role Name
                </label>
                <input
                  type="text"
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="e.g. Operations Manager, Seller Admin, Seller"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={roleDesc}
                  onChange={(e) => setRoleDesc(e.target.value)}
                  placeholder="Describe what this role manages..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="admin-btn-secondary text-xs py-2 px-4"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-primary text-xs py-2 px-5 font-bold font-grotesk"
                >
                  {editingRole ? 'Save Role' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
