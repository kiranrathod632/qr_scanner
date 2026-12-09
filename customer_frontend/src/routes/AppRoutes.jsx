import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useCustomerAuth } from "../context/CustomerAuthContext";
import PublicScanView from "../pages/scan/PublicScanView";
import CustomerWebsiteView from "../pages/website/CustomerWebsiteView";
import CustomerLoginView from "../pages/customerPortal/CustomerLoginView";
import CustomerRegisterView from "../pages/customerPortal/CustomerRegisterView";
import CustomerDashboardView from "../pages/customerPortal/CustomerDashboardView";

function RequireCustomerAuth({ children }) {
  const { customer, loading } = useCustomerAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0c0f17] text-xs font-grotesk font-bold text-slate-500">
        Loading Customer Portal...
      </div>
    );
  }
  if (!customer) {
    return <Navigate to="/customer/login" replace />;
  }
  return children;
}

export default function AppRoutes({ theme, onToggleTheme }) {
  return (
    <Routes>
      {/* Public Customer Website Routes */}
      <Route
        path="/"
        element={<CustomerWebsiteView theme={theme} onToggleTheme={onToggleTheme} />}
      />
      <Route
        path="/website"
        element={<CustomerWebsiteView theme={theme} onToggleTheme={onToggleTheme} />}
      />
      <Route
        path="/home"
        element={<CustomerWebsiteView theme={theme} onToggleTheme={onToggleTheme} />}
      />
      <Route
        path="/customer-website"
        element={<CustomerWebsiteView theme={theme} onToggleTheme={onToggleTheme} />}
      />

      {/* Customer Portal Auth & Dashboard Routes */}
      <Route
        path="/customer/login"
        element={<CustomerLoginView theme={theme} onToggleTheme={onToggleTheme} />}
      />
      <Route
        path="/customer/register"
        element={<CustomerRegisterView theme={theme} onToggleTheme={onToggleTheme} />}
      />
      <Route
        path="/customer/dashboard"
        element={
          <RequireCustomerAuth>
            <CustomerDashboardView theme={theme} onToggleTheme={onToggleTheme} />
          </RequireCustomerAuth>
        }
      />

      {/* Public QR Scan Route for any unknown person scanning a vehicle sticker */}
      <Route
        path="/scan"
        element={<PublicScanView theme={theme} onToggleTheme={onToggleTheme} />}
      />
      <Route
        path="/scan/:code"
        element={<PublicScanView theme={theme} onToggleTheme={onToggleTheme} />}
      />

      {/* Catch-all fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
