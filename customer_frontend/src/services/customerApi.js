import { getApiBaseUrl } from "./apiConfig";

const API_BASE_URL = getApiBaseUrl();

export const CUSTOMER_TOKEN_KEY = "rt_customer_token";

export const getCustomerToken = () =>
  localStorage.getItem(CUSTOMER_TOKEN_KEY) || "";

export const setCustomerToken = (token) => {
  if (token) localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
  else localStorage.removeItem(CUSTOMER_TOKEN_KEY);
};

async function customerRequest(endpoint, options = {}) {
  const { skipAuth = false, ...fetchOptions } = options;
  const token = skipAuth ? "" : getCustomerToken();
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
    if (response.status === 401 && token && !skipAuth) {
      setCustomerToken("");
      window.dispatchEvent(new CustomEvent("rt-customer-unauthorized"));
    }
    const err = new Error(payload.message || `Request failed (${response.status})`);
    err.status = response.status;
    err.code = payload.code || "";
    throw err;
  }

  return payload;
}

export const customerApi = {
  verifyQr: (code) =>
    customerRequest(
      `/customer-portal/verify-qr?code=${encodeURIComponent(String(code || "").trim())}`,
      { skipAuth: true }
    ),
  publicWebsite: {
    getPlans: () => customerRequest("/public/plans", { skipAuth: true }),
    registerCustomer: (body) =>
      customerRequest("/public/customer-register", {
        method: "POST",
        body: JSON.stringify(body),
        skipAuth: true,
      }),
  },
  publicScan: {
    getTagInfo: (code) =>
      customerRequest(`/scan/${encodeURIComponent(code)}`, { skipAuth: true }),
    notifyOwner: (code, body) =>
      customerRequest(`/scan/${encodeURIComponent(code)}/notify`, {
        method: "POST",
        body: JSON.stringify(body),
        skipAuth: true,
      }),
  },
  auth: {
    register: (body) =>
      customerRequest("/customer-portal/register", {
        method: "POST",
        body: JSON.stringify(body),
        skipAuth: true,
      }),
    login: (body) =>
      customerRequest("/customer-portal/login", {
        method: "POST",
        body: JSON.stringify(body),
        skipAuth: true,
      }),
    activateAccount: (body) =>
      customerRequest("/customer-portal/activate-account", {
        method: "POST",
        body: JSON.stringify(body),
        skipAuth: true,
      }),
    forgotPassword: (body) =>
      customerRequest("/customer-portal/forgot-password", {
        method: "POST",
        body: JSON.stringify(body),
        skipAuth: true,
      }),
    me: () => customerRequest("/customer-portal/me"),
  },
  dashboard: {
    get: () => customerRequest("/customer-portal/dashboard"),
    updateProfile: (body) =>
      customerRequest("/customer-portal/profile", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
  },
  vehicles: {
    add: (body) =>
      customerRequest("/customer-portal/vehicles", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (vehicleId, body) =>
      customerRequest(`/customer-portal/vehicles/${vehicleId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    remove: (vehicleId) =>
      customerRequest(`/customer-portal/vehicles/${vehicleId}`, {
        method: "DELETE",
      }),
  },
  emergencyContacts: {
    add: (body) =>
      customerRequest("/customer-portal/emergency-contacts", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (contactId, body) =>
      customerRequest(`/customer-portal/emergency-contacts/${contactId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    remove: (contactId) =>
      customerRequest(`/customer-portal/emergency-contacts/${contactId}`, {
        method: "DELETE",
      }),
  },
  alerts: {
    acknowledge: (alertId) =>
      customerRequest(`/customer-portal/alerts/${alertId}/acknowledge`, {
        method: "PATCH",
      }),
  },
  documents: {
    list: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return customerRequest(`/customer-portal/documents${qs ? `?${qs}` : ""}`);
    },
    add: (body) =>
      customerRequest("/customer-portal/documents", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (docId, body) =>
      customerRequest(`/customer-portal/documents/${docId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    remove: (docId) =>
      customerRequest(`/customer-portal/documents/${docId}`, {
        method: "DELETE",
      }),
    fetchFileBlobUrl: async (docId) => {
      const token = getCustomerToken();
      const response = await fetch(
        `${API_BASE_URL}/customer-portal/documents/${docId}/file`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload.message || "Failed to load document file");
      }
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      return { blobUrl, mimeType: blob.type };
    },
  },
};
