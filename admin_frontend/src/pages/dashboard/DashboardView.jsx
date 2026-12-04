import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  QrCode,
  Car,
  ScanLine,
  TrendingUp,
  ArrowRight,
  Store
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function DashboardView() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState({
    stats: {
      totalGeneratedQRs: 0,
      monthlyGeneratedQRs: 0,
      activeVehicles: 0,
      weeklyVehicles: 0,
      activeSellers: 0,
      distributorsCount: 0,
      todayScans: 0,
      maskedCallRate: '100%'
    },
    recentScans: [],
    topSellers: []
  });

  useEffect(() => {
    let mounted = true;
    adminApi.dashboard
      .summary()
      .then((res) => {
        if (mounted && res?.data) setSummary(res.data);
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Failed to load dashboard');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const stats = [
    {
      title: 'Total Generated QRs',
      value: Number(summary.stats.totalGeneratedQRs || 0).toLocaleString('en-IN'),
      change: `+${summary.stats.monthlyGeneratedQRs || 0} this month`,
      icon: QrCode,
      route: '/master/qr-generate',
      perm: 'qr_generate'
    },
    {
      title: 'Active Vehicles Protected',
      value: Number(summary.stats.activeVehicles || 0).toLocaleString('en-IN'),
      change: `+${summary.stats.weeklyVehicles || 0} this week`,
      icon: Car,
      route: '/vehicles/all',
      perm: 'customers_vehicles'
    },
    {
      title: 'Active Sellers & Hubs',
      value: Number(summary.stats.activeSellers || 0).toLocaleString('en-IN'),
      change: `${summary.stats.distributorsCount || 0} distributors`,
      icon: Store,
      route: '/users/seller',
      perm: 'sellers'
    },
    {
      title: "Today's QR Scans",
      value: Number(summary.stats.todayScans || 0).toLocaleString('en-IN'),
      change: `${summary.stats.maskedCallRate || '100%'} masked calls`,
      icon: ScanLine,
      route: '/activity/scans',
      perm: 'activity'
    }
  ];

  const recentScans = summary.recentScans || [];
  const topSellers = summary.topSellers || [];

  return (
    <div className="space-y-6">
      {/* 1. Welcome Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-100 bg-white/15 px-2.5 py-0.5 rounded-full font-grotesk">
              Operations Center
            </span>
            <span className="text-xs text-blue-100 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live System Active
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-grotesk tracking-tight text-white">
            RideTag Enterprise Console
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 mt-1 max-w-xl">
            Real-time status of physical QR sticker inventory, seller distribution, vehicle telemetry, and masked caller logs.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-center">
          {hasPermission('qr_generate') && (
            <button
              onClick={() => navigate('/master/qr-generate')}
              className="px-4 py-2.5 bg-white text-blue-700 hover:bg-blue-50 rounded-xl text-xs font-bold font-grotesk shadow-sm transition flex items-center gap-1.5"
            >
              <QrCode className="w-4 h-4" />
              <span>Generate QRs</span>
            </button>
          )}
          {hasPermission('qr_assign') && (
            <button
              onClick={() => navigate('/qr/assign')}
              className="px-4 py-2.5 bg-blue-500/40 hover:bg-blue-500/60 text-white border border-white/20 rounded-xl text-xs font-bold font-grotesk transition flex items-center gap-1.5"
            >
              <span>Assign Stock</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* 2. Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, idx) => {
          const IconComp = s.icon;
          return (
            <div
              key={idx}
              onClick={() => hasPermission(s.perm) && navigate(s.route)}
              className={`admin-card p-4.5 transition group ${
                hasPermission(s.perm)
                  ? 'cursor-pointer hover:border-blue-300 dark:hover:border-blue-700'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
                <span className="text-xs font-bold font-grotesk uppercase tracking-wider">
                  {s.title}
                </span>
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <IconComp className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black font-grotesk text-slate-900 dark:text-white">
                {loading ? '—' : s.value}
              </div>
              <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                <span>{s.change}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. Middle Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 admin-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1e2436] pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                  Live Scanner Activity Feed
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recent passerby scans and privacy call connections
              </p>
            </div>

            {hasPermission('activity') && (
              <button
                onClick={() => navigate('/activity/scans')}
                className="text-xs font-bold font-grotesk text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
              >
                <span>View All Scans</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="space-y-3">
            {recentScans.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                {loading ? 'Loading scan feed...' : 'No recent QR scan activity recorded yet.'}
              </div>
            ) : (
              recentScans.map((scan) => (
                <div
                  key={scan.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/60 dark:bg-[#151926] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5 font-mono font-bold text-xs border border-blue-200 dark:border-blue-900/40">
                      <ScanLine className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                          {scan.vehicleNo}
                        </span>
                        <span className="text-[11px] font-mono font-medium text-slate-500">
                          ({scan.tagId})
                        </span>
                      </div>
                      <div className="font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                        {scan.reason}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {scan.vehicleName} • {scan.scannerCity}
                      </div>
                    </div>
                  </div>

                  <div className="sm:text-right flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-0 border-slate-200 dark:border-[#22293e] pt-2 sm:pt-0">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold font-grotesk uppercase bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                      {scan.status}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium sm:mt-1">
                      {scan.time}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-4 admin-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1e2436] pb-3.5">
            <div>
              <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                Top Seller Partners
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Highest QR tag sales & activations
              </p>
            </div>
            {hasPermission('sellers') && (
              <button
                onClick={() => navigate('/users/seller')}
                className="text-xs font-bold font-grotesk text-blue-600 dark:text-blue-400 hover:underline"
              >
                All Sellers
              </button>
            )}
          </div>

          <div className="space-y-3">
            {topSellers.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                {loading ? 'Loading sellers...' : 'No sellers found.'}
              </div>
            ) : (
              topSellers.map((seller, idx) => (
                <div
                  key={seller.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-white dark:bg-[#151926] space-y-2"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-grotesk font-bold text-xs flex items-center justify-center">
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="font-bold font-grotesk text-xs text-slate-900 dark:text-white leading-tight">
                          {seller.shopName}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {seller.city}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-[#1c2234]">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Sold Tags</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {seller.soldCount} / {seller.quotaCount}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">Volume</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {seller.revenue}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {hasPermission('qr_assign') && (
            <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold font-grotesk text-slate-900 dark:text-white">
                  Need more stock?
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Allocate warehouse inventory
                </div>
              </div>
              <button
                onClick={() => navigate('/qr/assign')}
                className="admin-btn-primary text-xs py-1.5 px-3 font-grotesk"
              >
                Assign
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
