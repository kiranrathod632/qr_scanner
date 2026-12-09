const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const LOCAL_API_URL = "http://localhost:5000/api";
const PROD_API_URL = "https://qr-scanner-inc6.onrender.com/api";

/**
 * Resolves the backend API base URL.
 * Uses explicit VITE_API_URL when provided; otherwise uses localhost:5000 on local hosts and Render in production.
 */
export function getApiBaseUrl() {
  const envUrl = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
  if (envUrl) return envUrl;

  if (typeof window !== "undefined" && LOCAL_HOSTS.has(window.location.hostname)) {
    return LOCAL_API_URL;
  }

  return PROD_API_URL;
}

/**
 * Resolves the customer website base URL (used for QR scan links).
 */
export function getCustomerWebsiteUrl() {
  const envUrl = (
    import.meta.env.VITE_WEBSITE_URL ||
    import.meta.env.VITE_CUSTOMER_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  if (envUrl) return envUrl;

  if (typeof window !== "undefined" && LOCAL_HOSTS.has(window.location.hostname)) {
    return "http://localhost:5175";
  }

  return "https://ridetag.in";
}
