import React from 'react';
import { QrCode, Lock } from 'lucide-react';

/**
 * High-Visibility RideTag Visiting-Card QR Sticker.
 * Keeps the clean Midnight Navy & Royal Blue layout while boosting contrast,
 * headline legibility, and QR prominence so passersby notice it clearly on cars & bikes.
 */
export default function EmergencyStickerCard({
  tagCode = 'RT-10001',
  qrSrc = '',
  compact = false,
  size = 'md', // 'sm' (24/sheet) | 'md' (12/sheet) | 'lg' (6/sheet or mockup)
}) {
  const isSmall = compact || size === 'sm';
  const isLarge = size === 'lg';

  return (
    <div
      className={`w-full bg-white text-slate-950 border-[3px] border-[#1d4ed8] shadow-sm select-none overflow-hidden break-inside-avoid flex flex-col justify-between ${
        isSmall ? 'rounded-lg' : 'rounded-xl'
      }`}
    >
      {/* Top Header: High-Contrast Midnight Navy + Vivid SOS Alert Badge */}
      <div
        className={`bg-[#0f172a] text-white flex items-center justify-between gap-2 ${
          isSmall ? 'px-2.5 py-1' : isLarge ? 'px-4 py-2.5' : 'px-3 py-1.5'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`font-grotesk font-extrabold tracking-tight truncate ${
              isSmall ? 'text-[11px]' : isLarge ? 'text-[17px]' : 'text-[13.5px]'
            }`}
          >
            Ride<span className="text-[#60a5fa]">Tag</span>
          </span>
          {!isSmall && (
            <span
              className={`text-slate-300 font-bold uppercase tracking-widest border-l border-slate-600 pl-2 truncate ${
                isLarge ? 'text-[9px]' : 'text-[7.5px]'
              }`}
            >
              Vahan Rakshak
            </span>
          )}
        </div>

        <div
          className={`inline-flex items-center gap-1 rounded-full bg-[#dc2626] text-white font-black uppercase tracking-wider shrink-0 shadow-xs ${
            isSmall ? 'px-1.5 py-[1.5px] text-[6.5px]' : isLarge ? 'px-2.5 py-0.5 text-[9.5px]' : 'px-2 py-[2px] text-[7.5px]'
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
          <span>SOS • ALERT</span>
        </div>
      </div>

      {/* Main High-Contrast Visiting-Card Body (Extra Wide + Oversized QR) */}
      <div
        className={`flex-1 grid grid-cols-[1fr_1.08fr] items-stretch bg-white ${
          isSmall ? 'gap-2 px-2.5 py-1.5' : isLarge ? 'gap-4 px-5 py-2.5' : 'gap-3 px-3.5 py-2'
        }`}
      >
        {/* Left: High-Contrast Readable Callout for Cars & Bikes */}
        <div className="flex flex-col justify-between min-w-0 text-left">
          <div>
            <div
              className={`font-extrabold uppercase tracking-wider text-[#1d4ed8] leading-tight ${
                isSmall ? 'text-[6px]' : isLarge ? 'text-[10px]' : 'text-[7.5px]'
              }`}
            >
              Smart Vehicle Tag
            </div>
            <div
              className={`font-grotesk font-black uppercase text-black tracking-tight leading-[1.02] mt-0.5 ${
                isSmall ? 'text-[12px]' : isLarge ? 'text-[23px] sm:text-[25px]' : 'text-[16px]'
              }`}
            >
              Scan to Alert
              <br />
              <span className="text-[#1d4ed8]">Vehicle Owner</span>
            </div>
          </div>

          <div className={isSmall ? 'mt-2' : isLarge ? 'mt-4' : 'mt-3'}>
            <div
              className={`inline-flex items-center gap-1 rounded-md bg-blue-50 border border-[#1d4ed8]/40 text-slate-950 font-extrabold ${
                isSmall ? 'px-1.5 py-[2px] text-[6px]' : isLarge ? 'px-2.5 py-1 text-[9.5px]' : 'px-2 py-[3px] text-[7.5px]'
              }`}
            >
              <Lock className={`${isSmall ? 'w-2.5 h-2.5' : isLarge ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} text-[#1d4ed8] shrink-0`} />
              <span>Number 100% Private</span>
            </div>
          </div>
        </div>

        {/* Right: Oversized Pure Black QR + Compact Serial Code Pill */}
        <div className="flex flex-col items-center justify-between">
          <div className="w-full flex-1 aspect-square bg-white rounded-lg border border-slate-900/20 flex items-center justify-center overflow-hidden p-0">
            {qrSrc ? (
              <img
                src={qrSrc}
                alt={tagCode}
                className="w-full h-full object-contain scale-[1.09] contrast-125"
              />
            ) : (
              <QrCode className="w-16 h-16 text-black" />
            )}
          </div>

          <div
            className={`w-full mt-0.5 rounded bg-[#0f172a] text-white font-mono font-black text-center tracking-wider leading-none ${
              isSmall ? 'py-[1.5px] text-[7px]' : isLarge ? 'py-[3px] text-[11px]' : 'py-[2px] text-[8.5px]'
            }`}
          >
            {tagCode}
          </div>
        </div>
      </div>

      {/* Bottom High-Visibility Royal Blue Bar */}
      <div
        className={`bg-[#1d4ed8] text-white text-center font-bold tracking-wider uppercase ${
          isSmall ? 'py-[2px] text-[6px]' : isLarge ? 'py-1 text-[9px]' : 'py-[2.5px] text-[7px]'
        }`}
      >
        Scan with any camera • No app needed
      </div>
    </div>
  );
}
