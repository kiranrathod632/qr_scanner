import React from 'react';
import { Menu, X, QrCode, Sun, Moon, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ onToggleMobileMenu, mobileMenuOpen, theme, onToggleTheme }) {
  const { user, logout } = useAuth();
  const displayName = user?.full_name || 'Admin Console';
  const roleLabel = user?.role?.name || 'Administrator';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'AD';

  return (
    <header className="print:hidden sticky top-0 z-40 bg-white/95 dark:bg-[#0c0f17]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#1e2436] shadow-xs transition-colors">
      {/* 1440px Centered Container */}
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 flex items-center justify-between h-[64px] gap-2 sm:gap-3">
        {/* Left: Hamburger (Mobile) & Brand Logo */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMobileMenu}
            className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161b28] rounded-xl lg:hidden transition"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Brand Logo (hidden on mobile view) */}
          <div className="hidden sm:flex items-center gap-2.5 select-none cursor-pointer">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white font-grotesk font-black flex items-center justify-center text-sm shadow-sm shadow-blue-500/20">
              <QrCode className="w-4 h-4" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-grotesk font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
                Ride<b className="text-blue-600 font-extrabold">Tag</b>
              </span>
              <span className="text-[11px] font-grotesk font-bold uppercase tracking-wider text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-full">
                Admin
              </span>
            </div>
          </div>
        </div>

        {/* Right: Theme Toggle & Admin Profile */}
        <div className="flex items-center gap-2.5 sm:gap-3.5">
          {/* Status Badge */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-[#141824] border border-slate-200 dark:border-[#1e2436] text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Online</span>
          </div>

          {/* Theme Toggle Button (matching QR_Website) */}
          <button
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#22293e] hover:border-blue-500 bg-white dark:bg-[#141824] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer transition-colors shadow-2xs"
            aria-label="Toggle theme"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          {/* User Profile Avatar with Initials & Logout */}
          <div className="flex items-center gap-2.5 pl-1 border-l border-slate-200 dark:border-[#1e2436]">
            <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 font-grotesk font-bold flex items-center justify-center text-xs shadow-2xs">
              {initials}
            </div>
            <div className="hidden md:block text-left">
              <div className="text-xs font-bold font-grotesk text-slate-900 dark:text-white leading-tight">
                {displayName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {roleLabel}
              </div>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#22293e] hover:border-rose-400 hover:text-rose-600 bg-white dark:bg-[#141824] flex items-center justify-center text-slate-500 dark:text-slate-400 cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
