const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const TOKEN_KEY = "rt_admin_token";

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY) || "";
export const setStoredToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

async function apiRequest(endpoint, options = {}) {
  const { skipAuth = false, ...fetchOptions } = options;
  const token = skipAuth ? "" : getStoredToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(fetchOptions.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...fetchOptions,
    headers,
  });

  const payload = await response.json().catch(() => ({
    success: false,
    message: "Invalid server response",
  }));

  if (!response.ok || payload.success === false) {
    if (response.status === 401 && token) {
      setStoredToken("");
      window.dispatchEvent(new CustomEvent("rt-admin-unauthorized"));
    }
    const err = new Error(payload.message || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }

  return payload;
}

export async function downloadCsv(endpoint, filename) {
  const token = getStoredToken();
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    throw new Error(`Export failed (${response.status})`);
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export const adminApi = {
  auth: {
    login: (body) =>
      apiRequest("/admin/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    me: () => apiRequest("/admin/auth/me"),
  },
  dashboard: {
    summary: () => apiRequest("/admin/dashboard/summary"),
  },
  qr: {
    getBatches: () => apiRequest("/admin/qr/batches"),
    createBatch: (body) =>
      apiRequest("/admin/qr/batches", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    getBatchTags: (batchId, limit = 200) =>
      apiRequest(`/admin/qr/batches/${encodeURIComponent(batchId)}/tags?limit=${limit}`),
    exportBatchCsv: (batchId) =>
      downloadCsv(
        `/admin/qr/batches/${encodeURIComponent(batchId)}/export`,
        `${batchId}_tags.csv`
      ),
    getAllocations: () => apiRequest("/admin/qr/allocations"),
    createAllocation: (body) =>
      apiRequest("/admin/qr/allocations", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    getInventory: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return apiRequest(`/admin/qr/inventory${qs ? `?${qs}` : ""}`);
    },
    updateTagStatus: (id, status) =>
      apiRequest(`/admin/qr/inventory/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    updateTagPayment: (id, body) =>
      apiRequest(`/admin/qr/inventory/${id}/payment`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    activateTag: (id) =>
      apiRequest(`/admin/qr/inventory/${id}/activate`, {
        method: "POST",
      }),
    bulkActivateTags: (tagIds) =>
      apiRequest("/admin/qr/inventory/bulk-activate", {
        method: "POST",
        body: JSON.stringify({ tagIds }),
      }),
    bulkUpdateTagStatus: (tagIds, action) =>
      apiRequest("/admin/qr/inventory/bulk-status", {
        method: "POST",
        body: JSON.stringify({ tagIds, action }),
      }),
    exportInventoryCsv: () =>
      downloadCsv("/admin/qr/inventory/export", "qr_inventory.csv"),
  },
  plans: {
    list: () => apiRequest("/admin/plans"),
    create: (body) =>
      apiRequest("/admin/plans", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (id, body) =>
      apiRequest(`/admin/plans/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    toggle: (id) =>
      apiRequest(`/admin/plans/${id}/toggle`, {
        method: "PATCH",
      }),
    remove: (id) =>
      apiRequest(`/admin/plans/${id}`, {
        method: "DELETE",
      }),
  },
  users: {
    listAll: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return apiRequest(`/admin/users${qs ? `?${qs}` : ""}`);
    },
    toggleStatus: (id, entityType) =>
      apiRequest(`/admin/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ entityType }),
      }),
    listSellerAdmins: () => apiRequest("/admin/seller-admins"),
    getSellerAdminDetails: (id) =>
      apiRequest(`/admin/seller-admins/${id}/details`),
    sellQrToSellerAdmin: (id, body) =>
      apiRequest(`/admin/seller-admins/${id}/sell-qr`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    recordSellerAdminPayment: (id, orderId, body) =>
      apiRequest(`/admin/seller-admins/${id}/orders/${orderId}/payment`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    createSellerAdmin: (body) =>
      apiRequest("/admin/seller-admins", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateSellerAdmin: (id, body) =>
      apiRequest(`/admin/seller-admins/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    deleteSellerAdmin: (id) =>
      apiRequest(`/admin/seller-admins/${id}`, {
        method: "DELETE",
      }),
    listSellers: () => apiRequest("/admin/sellers"),
    getSellerDetails: (id) => apiRequest(`/admin/sellers/${id}/details`),
    markSellerTagsPaid: (id, body) =>
      apiRequest(`/admin/sellers/${id}/mark-paid`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    activateSellerPaidTags: (id, body) =>
      apiRequest(`/admin/sellers/${id}/activate-paid`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    createSeller: (body) =>
      apiRequest("/admin/sellers", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateSeller: (id, body) =>
      apiRequest(`/admin/sellers/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    deleteSeller: (id) =>
      apiRequest(`/admin/sellers/${id}`, {
        method: "DELETE",
      }),
    listCustomers: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return apiRequest(`/admin/customers${qs ? `?${qs}` : ""}`);
    },
    getCustomerDetails: (id) => apiRequest(`/admin/customers/${id}/details`),
    toggleCustomerStatus: (id) =>
      apiRequest(`/admin/customers/${id}/status`, {
        method: "PATCH",
      }),
    getCustomerFormOptions: () => apiRequest("/admin/customers/form-options"),
    verifyCustomerQr: (code) =>
      apiRequest(`/admin/customers/verify-qr?code=${encodeURIComponent(code)}`),
    createCustomer: (body) =>
      apiRequest("/admin/customers", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    linkQrToCustomer: (id, body) =>
      apiRequest(`/admin/customers/${id}/link-qr`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    addCustomerEmergencyContact: (id, body) =>
      apiRequest(`/admin/customers/${id}/emergency-contacts`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    deleteCustomerEmergencyContact: (id, contactId) =>
      apiRequest(`/admin/customers/${id}/emergency-contacts/${contactId}`, {
        method: "DELETE",
      }),
  },
  vehicles: {
    list: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return apiRequest(`/admin/vehicles${qs ? `?${qs}` : ""}`);
    },
    listEmergencyContacts: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return apiRequest(`/admin/emergency-contacts${qs ? `?${qs}` : ""}`);
    },
  },
  activity: {
    listScans: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return apiRequest(`/admin/activity/scans${qs ? `?${qs}` : ""}`);
    },
    exportScansCsv: () =>
      downloadCsv("/admin/activity/scans/export", "scan_telemetry_logs.csv"),
    listAlerts: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return apiRequest(`/admin/activity/alerts${qs ? `?${qs}` : ""}`);
    },
    listCalls: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return apiRequest(`/admin/activity/calls${qs ? `?${qs}` : ""}`);
    },
  },
  billing: {
    listOrders: () => apiRequest("/admin/billing/orders"),
    createOrder: (body) =>
      apiRequest("/admin/billing/orders", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    approveOrder: (id, body = {}) =>
      apiRequest(`/admin/billing/orders/${id}/approve`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    rejectOrder: (id, body = {}) =>
      apiRequest(`/admin/billing/orders/${id}/reject`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateOrder: (id, body) =>
      apiRequest(`/admin/billing/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    listSubscriptions: () => apiRequest("/admin/billing/subscriptions"),
    listCommissions: () => apiRequest("/admin/billing/commissions"),
    processPayout: (body) =>
      apiRequest("/admin/billing/commissions/payout", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },
  roles: {
    createRole: (body) =>
      apiRequest("/admin/roles", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateRole: (id, body) =>
      apiRequest(`/admin/roles/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    deleteRole: (id) =>
      apiRequest(`/admin/roles/${id}`, {
        method: "DELETE",
      }),
    listStaff: () => apiRequest("/admin/roles/staff"),
    createStaff: (body) =>
      apiRequest("/admin/roles/staff", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateStaff: (id, body) =>
      apiRequest(`/admin/roles/staff/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    deleteStaff: (id) =>
      apiRequest(`/admin/roles/staff/${id}`, {
        method: "DELETE",
      }),
    getMatrix: () => apiRequest("/admin/roles/matrix"),
    saveMatrix: (rolePermissions) =>
      apiRequest("/admin/roles/matrix", {
        method: "PUT",
        body: JSON.stringify({ rolePermissions }),
      }),
  },
  reports: {
    sales: () => apiRequest("/admin/reports/sales"),
    exportSalesCsv: () =>
      downloadCsv("/admin/reports/sales/export", "sales_report.csv"),
    analytics: () => apiRequest("/admin/reports/analytics"),
  },
  settings: {
    getGateways: () => apiRequest("/admin/settings/gateways"),
    updateGateways: (body) =>
      apiRequest("/admin/settings/gateways", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    getTemplates: () => apiRequest("/admin/settings/templates"),
    updateTemplate: (id, body) =>
      apiRequest(`/admin/settings/templates/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    getGeneral: () => apiRequest("/admin/settings/general"),
    updateGeneral: (body) =>
      apiRequest("/admin/settings/general", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
  },
  publicScan: {
    getTagInfo: (code) =>
      apiRequest(`/scan/${encodeURIComponent(code)}`, { skipAuth: true }),
    notifyOwner: (code, body) =>
      apiRequest(`/scan/${encodeURIComponent(code)}/notify`, {
        method: "POST",
        body: JSON.stringify(body),
        skipAuth: true,
      }),
  },
  publicWebsite: {
    getPlans: () => apiRequest("/public/plans", { skipAuth: true }),
    registerCustomer: (body) =>
      apiRequest("/public/customer-register", {
        method: "POST",
        body: JSON.stringify(body),
        skipAuth: true,
      }),
  },
};
