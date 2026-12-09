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
 * Resolves the separate Admin Console URL when configured via VITE_ADMIN_URL or in local dev.
 */
export function getAdminConsoleUrl() {
  const envUrl = (import.meta.env.VITE_ADMIN_URL || "").trim().replace(/\/+$/, "");
  if (envUrl) return envUrl;

  if (typeof window !== "undefined" && LOCAL_HOSTS.has(window.location.hostname)) {
    return "http://localhost:5176";
  }

  return "";
}
