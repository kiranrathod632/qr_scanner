import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  AlertTriangle,
  PhoneCall,
  ShieldCheck,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
  EyeOff
} from 'lucide-react';
import emergencySceneImg from '../assets/images/emergency-qr-scene.jpg';
import demoScanImg from '../assets/images/demo-scene-scan.jpg';
import demoSosImg from '../assets/images/demo-scene-sos.jpg';
import demoFamilyImg from '../assets/images/demo-scene-family.jpg';

const SCENE_DURATION_MS = 4000;

const SCENES = [
  {
    id: 0,
    step: '01',
    shortTitle: 'Road Incident',
    badge: 'Accident / Emergency',
    image: emergencySceneImg,
    imageAlt: 'Stopped vehicle with hazard lights on and passerby scanning windshield QR tag',
    title: 'Incident happens & passerby notices your vehicle',
    desc: 'If a road accident or breakdown happens, a helpful bystander sees the RideTag QR sticker right on your car windshield or bike.',
    hudLeft: {
      icon: AlertTriangle,
      text: 'Hazard ON • Incident Detected',
      tone: 'bg-amber-500/95 text-slate-950 animate-rt-hazard'
    },
    hudRight: {
      text: 'Windshield QR Visible',
      tone: 'bg-blue-600/95 text-white'
    }
  },
  {
    id: 1,
    step: '02',
    shortTitle: 'Bystander Scans QR',
    badge: 'No App Needed',
    image: demoScanImg,
    imageAlt: 'Hand holding smartphone scanning glowing royal-blue RideTag QR on windshield',
    title: 'Another person scans your QR with any phone camera',
    desc: 'No special app or login required. Any smartphone camera reads your RideTag QR sticker in under 2 seconds.',
    hudLeft: {
      icon: QrCode,
      text: 'Scanning Windshield QR...',
      tone: 'bg-blue-600/95 text-white'
    },
    hudRight: {
      text: 'Detected in 1.5s ✓',
      tone: 'bg-emerald-500/95 text-slate-950'
    }
  },
  {
    id: 2,
    step: '03',
    shortTitle: 'Tap Emergency SOS',
    badge: 'Number Masked',
    image: demoSosImg,
    imageAlt: 'Person beside car tapping Emergency SOS on smartphone while personal info stays privacy protected',
    title: 'Bystander selects Emergency SOS — privacy stays intact',
    desc: 'The scan screen shows your vehicle number and alert options while keeping your personal mobile number 100% hidden.',
    hudLeft: {
      icon: EyeOff,
      text: 'Phone Number 100% Masked',
      tone: 'bg-emerald-500/95 text-slate-950'
    },
    hudRight: {
      text: 'SOS Alert Tapped',
      tone: 'bg-rose-600/95 text-white animate-pulse'
    }
  },
  {
    id: 3,
    step: '04',
    shortTitle: 'Owner & Family Called',
    badge: 'Instant Alert',
    image: demoFamilyImg,
    imageAlt: 'Wireless call waves reaching relieved family answering emergency alert together at home',
    title: 'Owner & up to 3 family SOS contacts get alerted instantly',
    desc: 'Your registered emergency contacts and you receive an immediate alert & masked call so help reaches you fast.',
    hudLeft: {
      icon: PhoneCall,
      text: 'Calling Owner + 3 SOS Contacts',
      tone: 'bg-blue-600/95 text-white animate-pulse'
    },
    hudRight: {
      text: 'Help Notified ✓',
      tone: 'bg-emerald-500/95 text-slate-950'
    }
  }
];

export default function AnimatedAccidentScene() {
  const [activeScene, setActiveScene] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = setInterval(() => {
      setActiveScene((prev) => (prev + 1) % SCENES.length);
    }, SCENE_DURATION_MS);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const current = SCENES[activeScene];
  const HudIcon = current.hudLeft.icon;

  const goPrev = () => {
    setIsPlaying(false);
    setActiveScene((prev) => (prev - 1 + SCENES.length) % SCENES.length);
  };

  const goNext = () => {
    setIsPlaying(false);
    setActiveScene((prev) => (prev + 1) % SCENES.length);
  };

  return (
    <section
      id="live-story"
      className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18"
    >
      <div className="text-center max-w-2xl mx-auto mb-10 space-y-2.5">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-300 font-jakarta">
          <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-pulse" />
          <span>AI Visual Story • Live Demo</span>
        </div>
        <h2 className="text-2xl sm:text-4xl font-extrabold font-jakarta text-slate-900 dark:text-white tracking-tight">
          How Bystanders Reach Your Family in an{' '}
          <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-cyan-300 bg-clip-text text-transparent">
            Emergency
          </span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-jakarta">
          Watch the 4-scene animated walkthrough: after an accident or emergency, another person scans your QR and alerts your loved ones in seconds.
        </p>
      </div>

      {/* Video-Player Style Animated Stage */}
      <div className="rounded-3xl overflow-hidden bg-[#0b1222] border border-slate-200 dark:border-blue-400/25 shadow-2xl shadow-blue-950/15 dark:shadow-[0_0_50px_-15px_rgba(37,99,235,0.35)]">
        {/* Top Player Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#070b16] text-white flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-600/25 border border-blue-400/40 text-blue-300 text-[11px] font-bold font-jakarta">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Emergency Demo Reel</span>
            </span>
            <span className="text-xs font-semibold text-slate-300 hidden sm:inline font-jakarta">
              Scene {current.step} of 04 — {current.shortTitle}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous scene"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white transition font-jakarta"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Play</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next scene"
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Animated Visual Stage + Story Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 bg-slate-950 text-white">
          {/* Left Cinematic AI Motion-Graphics Canvas */}
          <div className="lg:col-span-7 relative min-h-[320px] sm:min-h-[410px] flex flex-col justify-between overflow-hidden bg-slate-950">
            <img
              key={`scene-img-${current.id}`}
              src={current.image}
              alt={current.imageAlt}
              className="absolute inset-0 w-full h-full object-cover animate-rt-kenburns"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-slate-950/60 pointer-events-none" />

            {activeScene === 1 && (
              <div className="absolute inset-x-10 top-1/3 h-16 pointer-events-none overflow-hidden">
                <div className="w-full h-0.5 bg-blue-400 shadow-[0_0_16px_#60a5fa] animate-rt-scan-beam" />
              </div>
            )}

            <div className="relative z-10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold shadow-lg font-jakarta ${current.hudLeft.tone}`}
              >
                <HudIcon className="w-3.5 h-3.5" />
                <span>{current.hudLeft.text}</span>
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold shadow-lg font-jakarta ${current.hudRight.tone}`}
              >
                <span>{current.hudRight.text}</span>
              </span>
            </div>

            <div className="relative z-10 p-4 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-white text-[10px] font-bold uppercase tracking-wider font-jakarta">
                  Step {current.step} • {current.badge}
                </span>
                <span className="text-[11px] font-mono text-blue-200 bg-slate-900/70 px-2.5 py-0.5 rounded-full border border-white/10">
                  RT-10001 • MH 12 AB 1234
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-100 font-semibold leading-relaxed font-jakarta drop-shadow">
                {current.desc}
              </p>

              <div className="flex items-center gap-2 pt-1">
                {SCENES.map((s) => {
                  const isCurrent = s.id === activeScene;
                  const isPast = s.id < activeScene;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Jump to ${s.shortTitle}`}
                      onClick={() => {
                        setActiveScene(s.id);
                        setIsPlaying(false);
                      }}
                      className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden cursor-pointer"
                    >
                      {isCurrent && isPlaying ? (
                        <div
                          key={`prog-${activeScene}`}
                          className="h-full rounded-full bg-blue-400 animate-rt-progress"
                        />
                      ) : (
                        <div
                          className={`h-full rounded-full transition-all ${
                            isCurrent
                              ? 'w-full bg-blue-400'
                              : isPast
                              ? 'w-full bg-blue-500/70'
                              : 'w-0'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Interactive Storyboard Timeline & CTA */}
          <div className="lg:col-span-5 bg-[#0b1222]/95 text-slate-100 p-5 sm:p-7 flex flex-col justify-between gap-5 border-t lg:border-t-0 lg:border-l border-white/10">
            <div className="space-y-2.5 animate-rt-fade-up" key={`copy-${current.id}`}>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-blue-400 font-jakarta">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Scene {current.step} • {current.badge}</span>
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold font-jakarta text-white leading-snug">
                {current.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed font-jakarta">
                {current.desc}
              </p>
            </div>

            <div className="space-y-2">
              {SCENES.map((scene) => {
                const isActive = scene.id === activeScene;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => {
                      setActiveScene(scene.id);
                      setIsPlaying(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      isActive
                        ? 'border-blue-500/80 bg-blue-500/15 text-blue-200 shadow-lg shadow-blue-950/30'
                        : 'border-white/10 bg-white/[0.03] hover:border-blue-400/40 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-6 h-6 rounded-lg font-mono text-[11px] font-black flex items-center justify-center ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {scene.step}
                      </span>
                      <span className="text-xs font-bold font-jakarta">
                        {scene.shortTitle}
                      </span>
                    </div>
                    {isActive ? (
                      <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    ) : (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {scene.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/scan"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 py-2.5 px-4 text-xs font-bold text-white shadow-lg shadow-blue-600/25 transition font-jakarta"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Try Live QR Scan</span>
              </Link>
              <Link
                to="/customer/register"
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] py-2.5 px-4 text-xs font-bold text-white transition font-jakarta"
              >
                <span>Protect Vehicle</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
