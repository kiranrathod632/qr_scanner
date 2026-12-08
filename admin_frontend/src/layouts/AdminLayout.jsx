import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';

export default function AdminLayout({ theme, onToggleTheme }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0c0f17] text-slate-800 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      {/* Top Navbar with 1440px Centered Container */}
      <Navbar
        onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        mobileMenuOpen={mobileMenuOpen}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      {/* App Shell: 1440px Centered Container matching responsive zoom behavior */}
      <div className="w-full max-w-[1440px] mx-auto flex-1 flex flex-col lg:grid lg:grid-cols-[260px_1fr] lg:items-start min-h-[calc(100vh-64px)] print:block">
        {/* Left Sidebar (Desktop Sticky + Mobile Drawer) */}
        <Sidebar
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        {/* Main Content Area via Router Outlet */}
        <main className="p-4 sm:p-6 lg:p-8 min-w-0 flex-1 w-full print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
