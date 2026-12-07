import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import AdminLayout from '../layouts/AdminLayout';
import { useAuth } from '../context/AuthContext';
import { useCustomerAuth } from '../context/CustomerAuthContext';
import LoginView from '../pages/auth/LoginView';
import PublicScanView from '../pages/scan/PublicScanView';
import CustomerWebsiteView from '../pages/website/CustomerWebsiteView';
import CustomerLoginView from '../pages/customerPortal/CustomerLoginView';
import CustomerRegisterView from '../pages/customerPortal/CustomerRegisterView';
import CustomerDashboardView from '../pages/customerPortal/CustomerDashboardView';

// Dashboard
import DashboardView from '../pages/dashboard/DashboardView';

// Master Management
import QrGenerateView from '../pages/qr/QrGenerateView';
import PricingView from '../pages/pricing/PricingView';

// User Management
import AllUsersView from '../pages/users/AllUsersView';
import SellerAdminView from '../pages/users/SellerAdminView';
import SellerView from '../pages/users/SellerView';
import CustomerView from '../pages/users/CustomerView';

// QR Operations
import QrAssignView from '../pages/qr/QrAssignView';
import QrInventoryView from '../pages/qr/QrInventoryView';
import QrPrintView from '../pages/qr/QrPrintView';

// Vehicle Management
import AllVehiclesView from '../pages/vehicles/AllVehiclesView';
import EmergencyContactsView from '../pages/vehicles/EmergencyContactsView';

// Scans & Activity
import ScanHistoryView from '../pages/activity/ScanHistoryView';
import AlertsLogView from '../pages/activity/AlertsLogView';
import CallRecordsView from '../pages/activity/CallRecordsView';

// Orders & Billing
import SellerOrdersView from '../pages/billing/SellerOrdersView';
import SubscriptionsView from '../pages/billing/SubscriptionsView';
import CommissionsView from '../pages/billing/CommissionsView';

// Roles & Permissions
import StaffUsersView from '../pages/roles/StaffUsersView';
import RolePermissionsView from '../pages/roles/RolePermissionsView';

// Reports & Analytics
import SalesReportsView from '../pages/reports/SalesReportsView';
import AnalyticsView from '../pages/reports/AnalyticsView';

// System Settings
import GatewaysView from '../pages/settings/GatewaysView';
import NotificationTemplatesView from '../pages/settings/NotificationTemplatesView';
import GeneralSettingsView from '../pages/settings/GeneralSettingsView';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0c0f17] text-xs font-grotesk font-bold text-slate-500">
        Loading RideTag Console...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}

function RequirePermission({ permission, excludeRoles, children }) {
  const { hasPermission, roleKey } = useAuth();
  if ((excludeRoles && excludeRoles.includes(roleKey)) || !hasPermission(permission)) {
    return (
      <div className="admin-card p-8 text-center max-w-md mx-auto mt-10 space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-extrabold font-grotesk text-slate-900 dark:text-white">
          Access Restricted
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your assigned role does not have permission to access this module. Contact your Super Administrator to update Role Permissions.
        </p>
      </div>
    );
  }
  return children;
}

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
  const { user } = useAuth();
  const { customer } = useCustomerAuth();

  return (
    <Routes>
      {/* Public Customer Website Routes (Separate from Admin Console) */}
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

      {/* Separate Admin / Partner Login Routes */}
      <Route
        path="/admin/login"
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <LoginView theme={theme} onToggleTheme={onToggleTheme} />
          )
        }
      />
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <LoginView theme={theme} onToggleTheme={onToggleTheme} />
          )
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

      <Route
        element={
          <RequireAuth>
            <AdminLayout theme={theme} onToggleTheme={onToggleTheme} />
          </RequireAuth>
        }
      >
        {/* Admin Console entry redirects to /dashboard */}
        <Route path="/admin" element={<Navigate to="/dashboard" replace />} />

        {/* 1. Dashboard Route */}
        <Route
          path="/dashboard"
          element={
            <RequirePermission permission="dashboard">
              <DashboardView />
            </RequirePermission>
          }
        />

        {/* 2. Master Management */}
        <Route
          path="/master/qr-generate"
          element={
            <RequirePermission permission="qr_generate">
              <QrGenerateView />
            </RequirePermission>
          }
        />
        <Route
          path="/master/pricing"
          element={
            <RequirePermission permission="pricing">
              <PricingView />
            </RequirePermission>
          }
        />

        {/* 3. User Management */}
        <Route
          path="/users/all"
          element={
            <RequirePermission permission="users">
              <AllUsersView />
            </RequirePermission>
          }
        />
        <Route
          path="/users/seller-admin"
          element={
            <RequirePermission permission={['users', 'sellers']}>
              <SellerAdminView />
            </RequirePermission>
          }
        />
        <Route
          path="/users/seller"
          element={
            <RequirePermission permission={['sellers', 'users']}>
              <SellerView />
            </RequirePermission>
          }
        />
        <Route
          path="/users/customer"
          element={
            <RequirePermission permission={['customers_vehicles', 'users']}>
              <CustomerView />
            </RequirePermission>
          }
        />

        {/* 4. QR Operations */}
        <Route
          path="/qr/assign"
          element={
            <RequirePermission permission="qr_assign">
              <QrAssignView />
            </RequirePermission>
          }
        />
        <Route
          path="/qr/inventory"
          element={
            <RequirePermission permission="qr_inventory">
              <QrInventoryView />
            </RequirePermission>
          }
        />
        <Route
          path="/qr/print"
          element={
            <RequirePermission permission="qr_inventory" excludeRoles={['seller']}>
              <QrPrintView />
            </RequirePermission>
          }
        />

        {/* 5. Vehicle Management */}
        <Route
          path="/vehicles/all"
          element={
            <RequirePermission permission="customers_vehicles">
              <AllVehiclesView />
            </RequirePermission>
          }
        />
        <Route
          path="/vehicles/emergency"
          element={
            <RequirePermission permission="customers_vehicles">
              <EmergencyContactsView />
            </RequirePermission>
          }
        />

        {/* 6. Scans & Activity */}
        <Route
          path="/activity/scans"
          element={
            <RequirePermission permission="activity">
              <ScanHistoryView />
            </RequirePermission>
          }
        />
        <Route
          path="/activity/alerts"
          element={
            <RequirePermission permission="activity">
              <AlertsLogView />
            </RequirePermission>
          }
        />
        <Route
          path="/activity/calls"
          element={
            <RequirePermission permission="activity">
              <CallRecordsView />
            </RequirePermission>
          }
        />

        {/* 7. Orders & Billing */}
        <Route
          path="/billing/seller-orders"
          element={
            <RequirePermission permission="orders">
              <SellerOrdersView />
            </RequirePermission>
          }
        />
        <Route
          path="/billing/subscriptions"
          element={
            <RequirePermission permission="orders">
              <SubscriptionsView />
            </RequirePermission>
          }
        />
        <Route
          path="/billing/commissions"
          element={
            <RequirePermission permission="commissions">
              <CommissionsView />
            </RequirePermission>
          }
        />

        {/* 8. Roles & Permissions */}
        <Route
          path="/roles/staff"
          element={
            <RequirePermission permission="roles">
              <StaffUsersView />
            </RequirePermission>
          }
        />
        <Route
          path="/roles/permissions"
          element={
            <RequirePermission permission="roles">
              <RolePermissionsView />
            </RequirePermission>
          }
        />

        {/* 9. Reports & Analytics */}
        <Route
          path="/reports/sales"
          element={
            <RequirePermission permission="reports">
              <SalesReportsView />
            </RequirePermission>
          }
        />
        <Route
          path="/reports/analytics"
          element={
            <RequirePermission permission="reports">
              <AnalyticsView />
            </RequirePermission>
          }
        />

        {/* 10. System Settings */}
        <Route
          path="/settings/gateways"
          element={
            <RequirePermission permission="gateways">
              <GatewaysView />
            </RequirePermission>
          }
        />
        <Route
          path="/settings/notifications"
          element={
            <RequirePermission permission="settings">
              <NotificationTemplatesView />
            </RequirePermission>
          }
        />
        <Route
          path="/settings/general"
          element={
            <RequirePermission permission="settings">
              <GeneralSettingsView />
            </RequirePermission>
          }
        />

        {/* Catch-all fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
