import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Layers,
  QrCode,
  IndianRupee,
  Users,
  UserCog,
  Store,
  UserCheck,
  Share2,
  Package,
  Printer,
  Car,
  PhoneCall,
  ScanLine,
  BellRing,
  ShoppingBag,
  CreditCard,
  Shield,
  Lock,
  BarChart3,
  TrendingUp,
  Settings,
  KeyRound,
  MessageSquareText,
  Sliders,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  X
} from 'lucide-react';

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, roleKey } = useAuth();

  // Accordion open states
  const [openSections, setOpenSections] = useState({
    master: location.pathname.startsWith('/master') || true,
    users: location.pathname.startsWith('/users') || false,
    qr: location.pathname.startsWith('/qr') || false,
    vehicles: location.pathname.startsWith('/vehicles') || false,
    activity: location.pathname.startsWith('/activity') || false,
    billing: location.pathname.startsWith('/billing') || false,
    roles: location.pathname.startsWith('/roles') || false,
    reports: location.pathname.startsWith('/reports') || false,
    settings: location.pathname.startsWith('/settings') || false,
  });

  // Automatically expand the section matching current path
  useEffect(() => {
    const p = location.pathname;
    if (p.startsWith('/master')) setOpenSections((s) => ({ ...s, master: true }));
    else if (p.startsWith('/users')) setOpenSections((s) => ({ ...s, users: true }));
    else if (p.startsWith('/qr')) setOpenSections((s) => ({ ...s, qr: true }));
    else if (p.startsWith('/vehicles')) setOpenSections((s) => ({ ...s, vehicles: true }));
    else if (p.startsWith('/activity')) setOpenSections((s) => ({ ...s, activity: true }));
    else if (p.startsWith('/billing')) setOpenSections((s) => ({ ...s, billing: true }));
    else if (p.startsWith('/roles')) setOpenSections((s) => ({ ...s, roles: true }));
    else if (p.startsWith('/reports')) setOpenSections((s) => ({ ...s, reports: true }));
    else if (p.startsWith('/settings')) setOpenSections((s) => ({ ...s, settings: true }));
  }, [location.pathname]);

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleNavClick = (path) => {
    navigate(path);
    if (onCloseMobile) onCloseMobile();
  };

  const isActive = (path) => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/';
    }
    return location.pathname === path;
  };

  // Helper for rendering an accordion group filtered by role permissions
  const renderAccordionGroup = (key, title, IconComp, items) => {
    const visibleItems = items.filter(
      (item) =>
        (!item.permission || hasPermission(item.permission)) &&
        (!item.excludeRoles || !item.excludeRoles.includes(roleKey))
    );
    if (visibleItems.length === 0) return null;

    const isOpen = openSections[key];
    const isAnyChildActive = visibleItems.some((item) => isActive(item.path));

    return (
      <div className="pt-1.5" key={key}>
        <button
          onClick={() => toggleSection(key)}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-grotesk font-bold text-sm transition-all text-left ${
            isAnyChildActive
              ? 'text-blue-700 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#161c2b]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <IconComp className={`w-4 h-4 shrink-0 ${isAnyChildActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
            <span className="whitespace-nowrap text-sm tracking-tight">{title}</span>
          </div>
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
          )}
        </button>

        {isOpen && (
          <div className="mt-1 pl-3.5 space-y-0.5 border-l-2 border-slate-200 dark:border-[#22293e] ml-3.5">
            {visibleItems.map((sub) => {
              const active = isActive(sub.path);
              const SubIcon = sub.icon;
              return (
                <button
                  key={sub.path}
                  onClick={() => handleNavClick(sub.path)}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg font-grotesk text-xs transition-all text-left ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 font-bold border border-blue-200/70 dark:border-blue-800/50 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161c2b] font-medium'
                  }`}
                >
                  <SubIcon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                  <span className="whitespace-nowrap">{sub.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between p-3 bg-transparent text-slate-800 dark:text-slate-200">
      <div className="space-y-1">
        <div className="px-3 pb-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider font-grotesk">
          Main Navigation
        </div>

        {/* 1. Dashboard */}
        <button
          onClick={() => handleNavClick('/dashboard')}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl font-grotesk font-bold text-sm transition-all text-left ${
            isActive('/dashboard')
              ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border-l-4 border-l-blue-600 border border-blue-200/70 dark:border-blue-800/50 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161c2b] border border-transparent'
          }`}
        >
          <LayoutDashboard className={`w-4 h-4 shrink-0 ${isActive('/dashboard') ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
          <span className="whitespace-nowrap">Dashboard</span>
        </button>

        {/* 2. Master Management */}
        {renderAccordionGroup('master', 'Master Management', Layers, [
          { label: 'QR Generate', path: '/master/qr-generate', icon: QrCode, permission: 'qr_generate' },
          { label: 'Pricing', path: '/master/pricing', icon: IndianRupee, permission: 'pricing' },
        ])}

        {/* 3. User Management */}
        {renderAccordionGroup('users', 'User Management', Users, [
          { label: 'All User', path: '/users/all', icon: Users, permission: 'users' },
          { label: 'Seller Admin', path: '/users/seller-admin', icon: UserCog, permission: ['users', 'sellers'] },
          { label: 'Seller', path: '/users/seller', icon: Store, permission: ['sellers', 'users'] },
          { label: 'Customer', path: '/users/customer', icon: UserCheck, permission: ['customers_vehicles', 'users'] },
        ])}

        {/* 4. QR Operations */}
        {renderAccordionGroup('qr', 'QR Operations', Package, [
          { label: 'QR Assign', path: '/qr/assign', icon: Share2, permission: 'qr_assign' },
          { label: 'QR Inventory', path: '/qr/inventory', icon: Package, permission: 'qr_inventory' },
          { label: 'Print & Export', path: '/qr/print', icon: Printer, permission: 'qr_inventory', excludeRoles: ['seller'] },
        ])}

        {/* 5. Vehicle Management */}
        {renderAccordionGroup('vehicles', 'Vehicle Management', Car, [
          { label: 'All Vehicles', path: '/vehicles/all', icon: Car, permission: 'customers_vehicles' },
          { label: 'Emergency Contacts', path: '/vehicles/emergency', icon: PhoneCall, permission: 'customers_vehicles' },
        ])}

        {/* 6. Scans & Alerts */}
        {renderAccordionGroup('activity', 'Scans & Alerts', ScanLine, [
          { label: 'Scan History', path: '/activity/scans', icon: ScanLine, permission: 'activity' },
          { label: 'Alerts Log', path: '/activity/alerts', icon: BellRing, permission: 'activity' },
          { label: 'Masked Call Logs', path: '/activity/calls', icon: PhoneCall, permission: 'activity' },
        ])}

        {/* 7. Orders & Billing */}
        {renderAccordionGroup('billing', 'Orders & Billing', ShoppingBag, [
          { label: 'Seller Orders', path: '/billing/seller-orders', icon: ShoppingBag, permission: 'orders' },
          { label: 'Subscriptions', path: '/billing/subscriptions', icon: CreditCard, permission: 'orders' },
          { label: 'Commissions', path: '/billing/commissions', icon: IndianRupee, permission: 'commissions' },
        ])}

        {/* 8. Roles & Permissions */}
        {renderAccordionGroup('roles', 'Roles & Permissions', Shield, [
          { label: 'Staff Users', path: '/roles/staff', icon: Shield, permission: 'roles' },
          { label: 'Role Permissions', path: '/roles/permissions', icon: Lock, permission: 'roles' },
        ])}

        {/* 9. Reports & Analytics */}
        {renderAccordionGroup('reports', 'Reports & Analytics', BarChart3, [
          { label: 'Sales Reports', path: '/reports/sales', icon: BarChart3, permission: 'reports' },
          { label: 'Analytics', path: '/reports/analytics', icon: TrendingUp, permission: 'reports' },
        ])}

        {/* 10. System Settings */}
        {renderAccordionGroup('settings', 'System Settings', Settings, [
          { label: 'Gateways', path: '/settings/gateways', icon: KeyRound, permission: 'gateways' },
          { label: 'Templates', path: '/settings/notifications', icon: MessageSquareText, permission: 'settings' },
          { label: 'General', path: '/settings/general', icon: Sliders, permission: 'settings' },
        ])}
      </div>

      {/* Bottom Information Box */}
      <div className="pt-4 mt-4 border-t border-slate-200 dark:border-[#1e2436]">
        <div className="p-3 rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/60 dark:bg-blue-950/30 text-xs text-slate-600 dark:text-slate-400 leading-relaxed shadow-2xs">
          <div className="font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5 font-grotesk">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            RideTag Admin v1.0
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Enterprise QR Operations Suite
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Left Sidebar: w-[260px] */}
      <nav
        aria-label="Admin Sidebar Navigation"
        className="print:hidden hidden lg:flex lg:flex-col p-2.5 border-r border-slate-200 dark:border-[#1e2436] bg-transparent lg:sticky lg:top-[64px] lg:h-[calc(100vh-64px)] lg:overflow-y-auto w-[260px] shrink-0"
      >
        {navContent}
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 left-0 w-[280px] max-w-[85vw] bg-white dark:bg-[#121622] border-r border-slate-200 dark:border-[#1e2436] shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200">
            <div className="h-[64px] px-4 flex items-center justify-between border-b border-slate-200 dark:border-[#1e2436]">
              <span className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">Admin Menu</span>
              <button
                onClick={onCloseMobile}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {navContent}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
