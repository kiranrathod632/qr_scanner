import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  ShieldCheck,
  PhoneCall,
  AlertTriangle,
  Ban,
  DoorOpen,
  Lightbulb,
  ShieldAlert,
  Car,
  Bike,
  Users,
  CheckCircle2,
  Sun,
  Moon,
  ArrowRight,
  ChevronDown,
  Lock,
  Smartphone,
  Star,
  Shield,
  Zap,
  EyeOff,
  Menu,
  X,
  Check,
  CreditCard,
  PlayCircle,
  Radio,
  Sparkles,
  Clock
} from 'lucide-react';
import { customerApi } from '../../services/customerApi';
import { getAdminConsoleUrl } from '../../services/apiConfig';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import AnimatedAccidentScene from '../../components/AnimatedAccidentScene';
import heroScanImg from '../../assets/images/hero-qr-scan.jpg';
import bikeTagImg from '../../assets/images/bike-qr-tag.jpg';
import carTagImg from '../../assets/images/car-qr-tag.jpg';
import stepSetImg from '../../assets/images/step-set-contacts.jpg';
import demoScanImg from '../../assets/images/demo-scene-scan.jpg';

const FALLBACK_PLANS = [
  {
    code: 'PLAN-1M',
    name: 'Monthly Flexi Plan',
    badge: 'Flexible',
    isPopular: false,
    price: 49,
    mrp: 99,
    durationLabel: '1 Month (30 Days)',
    qrCount: 1
  },
  {
    code: 'PLAN-1YR',
    name: '1 Year Smart Protection',
    badge: 'Most Popular',
    isPopular: true,
    price: 299,
    mrp: 499,
    durationLabel: '1 Year (365 Days)',
    qrCount: 1
  },
  {
    code: 'PLAN-COUPLE',
    name: 'Couple Combo Pack',
    badge: '2 QR Tags',
    isPopular: false,
    price: 499,
    mrp: 899,
    durationLabel: '1 Year (365 Days)',
    qrCount: 2
  },
  {
    code: 'PLAN-FAMILY',
    name: 'Family Combo Pack',
    badge: 'Best Value',
    isPopular: false,
    price: 899,
    mrp: 1599,
    durationLabel: '1 Year (365 Days)',
    qrCount: 4
  }
];

const VEHICLE_TAGS = [
  {
    id: 'bike-tag',
    icon: Bike,
    image: bikeTagImg,
    imageAlt: 'Motorcycle visor with laminated RideTag QR sticker',
    badge: 'Two-Wheeler Edition',
    isPopular: false,
    title: 'Bike & Scooter QR Tag',
    price: 499,
    specs: ['IP67 Waterproof', 'UV Laminated', 'Zero App'],
    subtitle:
      'Precision-laminated smart QR tag built for motorcycle visors, mudguards, and helmets.',
    highlights: [
      'Monsoon-proof & scratch-resistant finish',
      'Up to 3 Emergency SOS family contacts',
      '100% masked personal mobile number',
      'Instant No Parking & Emergency alerts'
    ]
  },
  {
    id: 'car-tag',
    icon: Car,
    image: carTagImg,
    imageAlt: 'Car windshield with RideTag Vehicle QR sticker',
    badge: 'Flagship Choice',
    isPopular: true,
    title: 'Car & SUV QR Tag',
    price: 499,
    specs: ['Windshield & Dash', 'Masked Relay', '3 SOS Contacts'],
    subtitle:
      'Crystal-clear inside-glass & dashboard QR tag crafted for modern cars, SUVs, and fleets.',
    highlights: [
      'Anti-glare windshield & dashboard ready',
      'Up to 3 Emergency SOS family contacts',
      '100% masked personal mobile number',
      'Door Open, Lights ON & Towing alerts'
    ]
  }
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    tag: 'GET TAG',
    icon: QrCode,
    image: carTagImg,
    imageAlt: 'RideTag laminated royal-blue QR sticker on vehicle',
    title: 'Get Your Bike or Car QR Tag',
    desc: 'Pick a smart RideTag QR sticker (₹499) for your car, bike, or scooter, or link a tag from a partner seller.'
  },
  {
    step: '02',
    tag: 'SET PROFILE',
    icon: Users,
    image: stepSetImg,
    imageAlt: 'Smartphone showing vehicle registration and 3 family SOS contacts',
    title: 'Register Vehicle & 3 SOS Contacts',
    desc: 'Create your vehicle profile with blood group, vehicle number, and up to 3 emergency family contacts.'
  },
  {
    step: '03',
    tag: 'SCAN & ALERT',
    icon: PhoneCall,
    image: demoScanImg,
    imageAlt: 'Bystander smartphone scanning RideTag QR code for instant alert',
    title: 'Anyone Scans → Instant Alert & Call',
    desc: 'When someone scans your QR and picks No Parking, Door Open, or Emergency Alert, you receive an instant call.'
  }
];

const SCENARIO_TABS = [
  {
    key: 'no_parking',
    num: '01',
    icon: Ban,
    label: 'Wrong Parking / Blocking',
    tag: 'Parking Etiquette',
    headline: 'Move your vehicle before a confrontation or tow.',
    detail:
      'Blocked a driveway or parked in a tight society lane? Anyone can scan your RideTag QR and notify you in under 2 seconds—without ever seeing your phone number.',
    outcome: 'Instant Masked Call + Location Note',
    color: 'text-amber-300 bg-amber-500/15 border-amber-400/30'
  },
  {
    key: 'emergency_alert',
    num: '02',
    icon: AlertTriangle,
    label: 'Road Accident & SOS',
    tag: 'Life-Saving SOS',
    headline: 'Reach 3 family members even if you cannot answer.',
    detail:
      'During roadside accidents or medical emergencies, bystanders scan your sticker and immediately alert you alongside up to 3 registered family SOS contacts.',
    outcome: 'Owner + 3 Family Contacts Alerted Simultaneously',
    color: 'text-rose-300 bg-rose-500/15 border-rose-400/30'
  },
  {
    key: 'door_open',
    num: '03',
    icon: DoorOpen,
    label: 'Door or Window Left Open',
    tag: 'Theft & Rain Shield',
    headline: 'Spot unlocked doors or open windows in seconds.',
    detail:
      'Forgot to roll up your car window before a downpour or left a door unlatched? Kind passersby can alert you immediately.',
    outcome: 'Instant Vehicle Security Alert',
    color: 'text-blue-300 bg-blue-500/15 border-blue-400/30'
  },
  {
    key: 'lights_on',
    num: '04',
    icon: Lightbulb,
    label: 'Headlights Left ON',
    tag: 'Battery Saver',
    headline: 'Never return to a dead battery in a parking lot.',
    detail:
      'Parked in daylight and left your headlights or cabin lights switched on? Receive a quick ping from anyone walking past your vehicle.',
    outcome: 'Instant Headlights ON Notification',
    color: 'text-indigo-300 bg-indigo-500/15 border-indigo-400/30'
  },
  {
    key: 'towing_warning',
    num: '05',
    icon: ShieldAlert,
    label: 'Towing Zone Warning',
    tag: 'Fine Prevention',
    headline: 'Beat the towing crane with real-time alerts.',
    detail:
      'Get an urgent alert if traffic authorities arrive near your vehicle so you can move it before it gets towed or clamped.',
    outcome: 'Priority Urgent Call Alert',
    color: 'text-purple-300 bg-purple-500/15 border-purple-400/30'
  }
];

const PREVIEW_REASONS = [
  { key: 'no_parking', label: 'No Parking', icon: Ban },
  { key: 'emergency_alert', label: 'Emergency SOS', icon: AlertTriangle },
  { key: 'door_open', label: 'Door Open', icon: DoorOpen },
  { key: 'lights_on', label: 'Lights ON', icon: Lightbulb },
  { key: 'towing_warning', label: 'Towing', icon: ShieldAlert }
];

const PREVIEW_MESSAGES = {
  no_parking: 'Instant Wrong Parking Alert + Masked Call',
  emergency_alert: 'Urgent SOS Alert + 3 Emergency Contacts',
  door_open: 'Instant Door / Window Alert + Masked Call',
  lights_on: 'Instant Headlights ON Alert + Masked Call',
  towing_warning: 'Priority Towing Warning + Masked Call'
};

const TESTIMONIALS = [
  {
    initials: 'RS',
    name: 'Rahul Sharma',
    meta: 'Royal Enfield Classic 350 • Bangalore',
    tag: 'Towing Avoided',
    quote:
      'My bike was parked near a busy market gate while I was in a meeting. Someone scanned the QR and alerted me before it got towed. Lifesaver!'
  },
  {
    initials: 'PP',
    name: 'Priya Patel',
    meta: 'Honda City • Mumbai',
    tag: 'Battery Saved',
    quote:
      'Left my car headlights on at a mall parking lot. A passerby scanned the RideTag sticker and notified me privately within 30 seconds.'
  },
  {
    initials: 'AK',
    name: 'Amit Kumar',
    meta: 'Hyundai Creta • Delhi NCR',
    tag: '100% Privacy',
    quote:
      'I never wanted to stick my personal phone number on the windshield. RideTag lets society guards and neighbours reach me safely.'
  },
  {
    initials: 'SR',
    name: 'Sneha Reddy',
    meta: 'Activa 6G • Hyderabad',
    tag: 'Family SOS',
    quote:
      'Having 3 family SOS contacts linked to my scooter QR gives me and my parents real peace of mind during late evening commutes.'
  }
];

const FAQS = [
  {
    q: 'Does the person scanning my QR sticker need to download an app?',
    a: 'No app is required. Any smartphone camera or QR scanner opens the alert page directly in the browser in under 2 seconds.'
  },
  {
    q: 'Will my personal mobile number be visible on the car or scan screen?',
    a: 'No. Your mobile number stays masked on the scan page, keeping your privacy protected from misuse or spam.'
  },
  {
    q: 'How many emergency contacts can I add to my vehicle profile?',
    a: 'You can add up to 3 emergency family or friend contacts while registering or updating your vehicle profile.'
  },
  {
    q: 'Can I link a QR sticker I already bought from a RideTag seller or garage?',
    a: 'Yes! Enter or scan your sticker code (for example RT-10001) during registration in the Customer Portal to activate it immediately.'
  },
  {
    q: 'Where should I place my RideTag QR sticker?',
    a: 'For cars, place it on the inside of the front windshield or rear glass for clear visibility. For bikes and scooters, stick it on the mudguard, visor, or fuel tank.'
  },
  {
    q: 'Can I update my contact details or emergency numbers later?',
    a: 'Yes. Log in anytime to your Customer Dashboard to update your vehicle details, emergency contacts, or alert preferences instantly.'
  }
];

/**
 * Scroll-reveal wrapper that smoothly animates sections/cards into view on scroll.
 */
function Reveal({ children, className = '', delayMs = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
}

export default function CustomerWebsiteView({ theme, onToggleTheme }) {
  const { customer } = useCustomerAuth();
  const [plans, setPlans] = useState(FALLBACK_PLANS);
  const [previewReason, setPreviewReason] = useState('no_parking');
  const [activeScenarioIdx, setActiveScenarioIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    customerApi.publicWebsite
      .getPlans()
      .then((res) => {
        if (Array.isArray(res?.data) && res.data.length > 0) {
          setPlans(res.data);
        }
      })
      .catch(() => {
        // Fallback plans already set
      });
  }, []);

  const adminConsoleUrl = getAdminConsoleUrl();
  const primaryCtaPath = customer ? '/customer/dashboard' : '/customer/register';
  const activeScenario = SCENARIO_TABS[activeScenarioIdx];
  const ActiveScenarioIcon = activeScenario.icon;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#060913] text-slate-800 dark:text-slate-100 font-jakarta transition-colors duration-300 selection:bg-blue-600 selection:text-white relative overflow-x-hidden">
      {/* Global Ambient Glow Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 -left-32 w-[500px] h-[500px] rounded-full bg-blue-500/10 dark:bg-blue-600/18 blur-[130px]" />
        <div className="absolute top-[42%] -right-40 w-[460px] h-[460px] rounded-full bg-indigo-500/10 dark:bg-indigo-600/14 blur-[130px]" />
      </div>

      {/* Glassmorphic Responsive Navbar */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#060913]/85 backdrop-blur-2xl border-b border-slate-200/80 dark:border-white/[0.08] transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[70px] flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/25 group-hover:scale-105 transition-transform">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
                Ride<span className="text-blue-600 dark:text-blue-400">Tag</span>
              </span>
              <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-blue-300/80 border-l border-slate-200 dark:border-white/15 pl-2">
                Vahan Rakshak
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-slate-600 dark:text-slate-300">
            <a href="#cockpit" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              Home
            </a>
            <a href="#features" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              About
            </a>
            <a href="#live-story" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              Live Demo
            </a>
            <a href="#tags" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              QR Tags
            </a>
            <a href="#plans" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              Plans
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/scan"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:border-blue-500 dark:hover:border-blue-400/40 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
            >
              <QrCode className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Scan QR</span>
            </Link>

            {customer ? (
              <Link
                to="/customer/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/25 transition"
              >
                <span>My Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/customer/login"
                  className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05] transition"
                >
                  Login
                </Link>
                <Link
                  to="/customer/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/25 transition"
                >
                  <span>Activate Tag</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}

            <button
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:border-blue-500/60 flex items-center justify-center text-slate-600 dark:text-slate-300 transition"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden w-9 h-9 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] flex items-center justify-center text-slate-700 dark:text-slate-200"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#080d1b]/95 backdrop-blur-xl px-4 py-4 space-y-2.5 animate-rt-fade-up">
            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200">
                About
              </a>
              <a href="#live-story" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200">
                Live Demo
              </a>
              <a href="#tags" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200">
                QR Tags
              </a>
              <a href="#plans" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-200">
                Plans
              </a>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Link
                to="/scan"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.04] text-xs font-bold text-slate-800 dark:text-white"
              >
                <QrCode className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Scan QR</span>
              </Link>
              {!customer && (
                <Link
                  to="/customer/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 inline-flex items-center justify-center py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.04] text-xs font-bold text-slate-800 dark:text-white"
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Responsive Hero + Automotive HUD Cockpit */}
      <section id="cockpit" className="relative z-10 bg-hero-grid border-b border-slate-200/80 dark:border-white/[0.08]">
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Hero Left Copy */}
            <div className="lg:col-span-5 space-y-6 animate-rt-fade-up">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-blue-700 dark:text-blue-300 text-[11px] font-bold uppercase tracking-wider">
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600 dark:bg-blue-400" />
                </span>
                <span>RideTag Safety OS • Tags ₹499</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-extrabold font-jakarta text-slate-900 dark:text-white leading-[1.07] tracking-[-0.03em]">
                Smart Vehicle Protection.{' '}
                <span className="bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-600 dark:from-blue-400 dark:via-cyan-300 dark:to-indigo-400 bg-clip-text text-transparent animate-rt-shimmer">
                  Zero Number Leak.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                Encrypted QR tags for Indian cars and bikes. Anyone can scan and alert you or 3 family SOS contacts in seconds—while your personal mobile number stays hidden.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={primaryCtaPath}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-xl shadow-blue-600/30 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <span>{customer ? 'Open My Dashboard' : 'Activate QR Tag — ₹499'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#live-story"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/15 text-slate-800 dark:text-white text-sm font-bold shadow-sm transition-all hover:-translate-y-0.5"
                >
                  <PlayCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>Watch Accident Demo</span>
                </a>
              </div>

              {/* Glass Telemetry Metrics */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                {[
                  { val: '< 2s', lbl: 'Camera Scan' },
                  { val: '3 SOS', lbl: 'Family Contacts' },
                  { val: '100%', lbl: 'Number Masked' }
                ].map((m) => (
                  <div
                    key={m.lbl}
                    className="rounded-2xl bg-white/90 dark:bg-white/[0.04] border border-slate-200/90 dark:border-white/10 p-3 backdrop-blur-md shadow-sm hover:-translate-y-0.5 transition-transform"
                  >
                    <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white">{m.val}</div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{m.lbl}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero Right: Responsive Glass Cockpit Card */}
            <div className="lg:col-span-7 animate-rt-fade-up">
              <div className="rounded-[26px] bg-white/90 dark:bg-[#0b1222]/85 backdrop-blur-2xl border border-slate-200/90 dark:border-blue-400/25 p-4 sm:p-5 shadow-2xl shadow-blue-950/10 dark:shadow-[0_0_65px_-15px_rgba(37,99,235,0.4)] space-y-4">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/10">
                  <img
                    src={heroScanImg}
                    alt="Person scanning a smart RideTag QR sticker on a vehicle windshield"
                    className="w-full h-52 sm:h-64 object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060913]/95 via-[#060913]/25 to-[#060913]/15" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-[#060913]/85 backdrop-blur-md text-blue-200 px-3 py-1 rounded-full border border-blue-400/30">
                      <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
                      <span>Shield Active • RT-10001</span>
                    </span>

                    <div className="relative w-12 h-12 rounded-xl bg-white text-blue-700 flex items-center justify-center shadow-lg overflow-hidden animate-rt-float">
                      <QrCode className="w-8 h-8" />
                      <div className="absolute left-1 right-1 top-1 h-0.5 bg-blue-600 shadow-[0_0_8px_#2563eb] animate-rt-scan-beam" />
                    </div>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-[#060913]/85 backdrop-blur-md border border-white/15 px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-base sm:text-lg font-black font-mono tracking-wider text-white">
                        MH 12 AB 1234
                      </div>
                      <div className="text-[11px] text-blue-200">
                        Owner Privacy Protected • +91 ••••• ••210
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 px-3 py-1 rounded-full">
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Number Masked</span>
                    </span>
                  </div>
                </div>

                {/* Live Alert Console */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Interactive Scanner HUD
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                      <Clock className="w-3 h-3" />
                      <span>Tap an alert</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {PREVIEW_REASONS.map((r) => {
                      const active = previewReason === r.key;
                      return (
                        <button
                          key={r.key}
                          type="button"
                          onClick={() => setPreviewReason(r.key)}
                          className={`p-2.5 rounded-xl border text-center transition-all text-[11px] font-bold flex flex-col items-center gap-1.5 ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white shadow-lg shadow-blue-600/30 -translate-y-0.5'
                              : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:border-blue-400/60'
                          }`}
                        >
                          <r.icon className="w-4 h-4" />
                          <span className="leading-tight">{r.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300">
                    <PhoneCall className="w-4 h-4 shrink-0 animate-pulse" />
                    <span>{PREVIEW_MESSAGES[previewReason]}</span>
                  </div>
                  <Link
                    to="/scan"
                    className="text-[11px] font-extrabold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Open Live Scanner</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Scenario HUD (Sleek Dark Contrast Band in Both Modes) */}
      <section id="features" className="relative z-10 py-16 sm:py-20 bg-slate-900 dark:bg-[#080d1a] text-white border-b border-slate-800 dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-xs font-bold uppercase tracking-wider text-blue-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Five Critical Safeguards</span>
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold font-jakarta text-white tracking-tight">
                  Engineered for Every{' '}
                  <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
                    Road &amp; Parking Moment
                  </span>
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 max-w-sm">
                Select a scenario to inspect how RideTag protects your vehicle and personal privacy.
              </p>
            </div>
          </Reveal>

          <Reveal delayMs={100}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left Selector */}
              <div className="lg:col-span-5 space-y-2.5">
                {SCENARIO_TABS.map((tab, idx) => {
                  const TabIcon = tab.icon;
                  const active = activeScenarioIdx === idx;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveScenarioIdx(idx)}
                      className={`w-full text-left px-4 py-3.5 rounded-2xl border backdrop-blur-xl transition-all flex items-center justify-between gap-3 ${
                        active
                          ? 'bg-blue-600/20 border-blue-400/60 shadow-[0_0_30px_-10px_rgba(59,130,246,0.5)] translate-x-1'
                          : 'bg-white/[0.03] border-white/10 hover:border-blue-400/30 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform ${
                            active ? `${tab.color} scale-105` : 'bg-white/[0.05] border-white/10 text-slate-400'
                          }`}
                        >
                          <TabIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-extrabold text-white">
                            {tab.label}
                          </div>
                          <div className="text-[11px] text-slate-400">{tab.tag}</div>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-xs font-bold ${
                          active ? 'text-blue-400' : 'text-slate-600'
                        }`}
                      >
                        {tab.num}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Glowing Glass Console */}
              <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-[#0e172d] via-[#0b1222] to-[#080d1a] backdrop-blur-2xl border border-blue-400/25 p-6 sm:p-9 flex flex-col justify-between gap-6 shadow-[0_0_50px_-15px_rgba(37,99,235,0.3)]">
                <div className="space-y-4 animate-rt-fade-up" key={activeScenario.key}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${activeScenario.color}`}
                    >
                      <ActiveScenarioIcon className="w-3.5 h-3.5" />
                      <span>{activeScenario.tag}</span>
                    </span>
                    <span className="text-[11px] font-mono text-blue-300/70">
                      PRIVACY SHIELD • VERIFIED
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-extrabold font-jakarta text-white leading-snug">
                    {activeScenario.headline}
                  </h3>

                  <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                    {activeScenario.detail}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      1. Scanner Action
                    </div>
                    <div className="text-xs font-extrabold text-white">
                      Camera Scan (&lt; 2s)
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      2. Privacy Layer
                    </div>
                    <div className="text-xs font-extrabold text-emerald-400">
                      Phone 100% Masked
                    </div>
                  </div>
                  <div className="rounded-2xl bg-blue-600/20 border border-blue-400/40 p-4 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                      3. Instant Outcome
                    </div>
                    <div className="text-xs font-extrabold text-white">
                      {activeScenario.outcome}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* AI Storyboard Live Emergency Walkthrough */}
      <div className="relative z-10">
        <Reveal>
          <AnimatedAccidentScene />
        </Reveal>
      </div>

      {/* Flagship Hardware Studio: Bike & Car QR Tags (₹499 Each) */}
      <section id="tags" className="relative z-10 py-16 sm:py-20 border-y border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#080d1a]/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-300">
                  Smart Vehicle Hardware
                </div>
                <h2 className="text-2xl sm:text-4xl font-extrabold font-jakarta text-slate-900 dark:text-white tracking-tight">
                  Bike &amp; Car QR Tags —{' '}
                  <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-cyan-300 bg-clip-text text-transparent">
                    Flat ₹499
                  </span>
                </h2>
              </div>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200">
                <span>Transparent Tag Price:</span>
                <span className="text-base font-black text-blue-600 dark:text-blue-400">₹499</span>
                <span className="text-slate-400">for Bike or Car</span>
              </div>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
            {VEHICLE_TAGS.map((tag, idx) => {
              const TagIcon = tag.icon;
              return (
                <Reveal key={tag.id} delayMs={idx * 120}>
                  <div
                    className={`group relative h-full rounded-[28px] overflow-hidden bg-slate-50 dark:bg-[#0b1222]/90 backdrop-blur-2xl flex flex-col justify-between transition-all duration-500 hover:-translate-y-2 ${
                      tag.isPopular
                        ? 'border-2 border-blue-500 dark:border-blue-400/70 shadow-2xl shadow-blue-600/20 dark:shadow-[0_0_55px_-12px_rgba(37,99,235,0.55)]'
                        : 'border border-slate-200 dark:border-white/15 hover:border-blue-500/70 shadow-xl hover:shadow-2xl hover:shadow-blue-600/15'
                    }`}
                  >
                    <div>
                      <div className="relative h-64 sm:h-72 overflow-hidden bg-slate-950">
                        <img
                          src={tag.image}
                          alt={tag.imageAlt}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#080e1d] via-[#080e1d]/20 to-slate-950/25" />

                        <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full shadow-md ${
                              tag.isPopular
                                ? 'bg-blue-600 text-white'
                                : 'bg-white/95 dark:bg-slate-950/85 text-slate-900 dark:text-blue-200 border border-white/15'
                            }`}
                          >
                            {tag.badge}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-slate-950/85 backdrop-blur-md text-emerald-300 border border-emerald-400/35 px-3 py-1 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span>Privacy Shield</span>
                          </span>
                        </div>

                        <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/40 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300">
                              <TagIcon className="w-5 h-5" />
                            </div>
                            <div>
                              <h3 className="font-extrabold font-jakarta text-lg sm:text-xl text-white">
                                {tag.title}
                              </h3>
                              <div className="text-[11px] text-blue-200 font-medium">
                                Instant Activation • Zero App
                              </div>
                            </div>
                          </div>
                          <div className="px-3.5 py-1.5 rounded-2xl bg-[#060913]/85 backdrop-blur-md border border-blue-400/40 text-right shadow-lg">
                            <div className="text-xl sm:text-2xl font-black text-blue-300 leading-none">
                              ₹{tag.price}
                            </div>
                            <div className="text-[9px] font-bold text-slate-300 uppercase tracking-wider mt-0.5">
                              Per Tag
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-6 space-y-4">
                        <div className="flex flex-wrap gap-1.5">
                          {tag.specs.map((spec) => (
                            <span
                              key={spec}
                              className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-blue-200"
                            >
                              {spec}
                            </span>
                          ))}
                        </div>

                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {tag.subtitle}
                        </p>

                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs text-slate-700 dark:text-slate-300">
                          {tag.highlights.map((h) => (
                            <li key={h} className="flex items-start gap-2">
                              <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="px-6 pb-6 space-y-3">
                      <Link
                        to={primaryCtaPath}
                        className={`w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl text-xs font-bold transition-all ${
                          tag.isPopular
                            ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/35'
                            : 'bg-white dark:bg-white/[0.06] hover:bg-blue-600 dark:hover:bg-blue-600 border border-slate-300 dark:border-white/15 hover:border-blue-600 text-slate-900 dark:text-white hover:text-white'
                        }`}
                      >
                        <span>{customer ? 'Manage Tag' : `Get ${tag.title} — ₹499`}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </Link>
                      <div className="h-0.5 w-full bg-slate-200/70 dark:bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full w-0 group-hover:w-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-500" />
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works: 3 Visual Step Cards with Ambient Images & Hover Animations */}
      <section id="how-it-works" className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-300">
              3 Simple Steps
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold font-jakarta text-slate-900 dark:text-white tracking-tight">
              Protected in{' '}
              <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-cyan-300 bg-clip-text text-transparent">
                Under 2 Minutes
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium">
              Get your QR tag, add up to 3 family SOS contacts, and stay protected everywhere.
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-stretch">
          {HOW_IT_WORKS_STEPS.map((item, idx) => {
            const StepIcon = item.icon;
            return (
              <React.Fragment key={item.step}>
                <Reveal delayMs={idx * 120} className="lg:col-span-3">
                  <div className="h-full group relative overflow-hidden rounded-2xl bg-white dark:bg-[#0b1222]/90 backdrop-blur-xl border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 flex flex-col justify-between space-y-4 hover:-translate-y-2 hover:border-blue-500/70 dark:hover:border-blue-400/60 hover:shadow-2xl hover:shadow-blue-600/15 dark:hover:shadow-[0_0_40px_-10px_rgba(59,130,246,0.45)] transition-all duration-300">
                    {/* Subtle Ambient Background Image */}
                    <img
                      src={item.image}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover opacity-[0.07] dark:opacity-[0.1] group-hover:opacity-[0.16] dark:group-hover:opacity-[0.22] group-hover:scale-110 transition-all duration-500 pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-white/75 via-white/85 to-white/95 dark:from-[#0b1222]/75 dark:via-[#0b1222]/85 dark:to-[#0b1222]/95 pointer-events-none" />

                    <div className="relative z-10 space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-400/30 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-colors duration-300">
                          {item.step} • {item.tag}
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-white/[0.06] border border-blue-200/60 dark:border-white/10 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-110 group-hover:rotate-6 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                          <StepIcon className="w-5 h-5" />
                        </div>
                      </div>

                      <div className="relative h-36 rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-slate-100 dark:bg-slate-950">
                        <img
                          src={item.image}
                          alt={item.imageAlt}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 dark:from-[#060913]/60 via-transparent to-transparent" />
                      </div>

                      <div className="space-y-1.5">
                        <h3 className="font-extrabold font-jakarta text-base text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors duration-300">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>

                    <div className="relative z-10 h-0.5 w-full bg-slate-200/80 dark:bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full w-0 group-hover:w-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-500" />
                    </div>
                  </div>
                </Reveal>

                {idx < HOW_IT_WORKS_STEPS.length - 1 && (
                  <div className="hidden lg:flex lg:col-span-1 items-center justify-center">
                    <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-blue-600 dark:text-blue-400 flex items-center justify-center animate-pulse">
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {/* Dynamic Protection & Combo Plans */}
      <section id="plans" className="relative z-10 py-16 border-t border-slate-200 dark:border-white/[0.08] bg-slate-100/70 dark:bg-[#080d1a]/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto mb-10 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Protection &amp; Combo Plans
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold font-jakarta text-slate-900 dark:text-white tracking-tight">
                Flexible Plans for Riders &amp; Families
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((plan, idx) => (
              <Reveal key={plan.code} delayMs={idx * 80}>
                <div
                  className={`h-full rounded-2xl bg-white dark:bg-[#0b1222]/90 backdrop-blur-xl p-5 flex flex-col justify-between space-y-5 hover:-translate-y-1.5 transition-all duration-300 ${
                    plan.isPopular
                      ? 'border-2 border-blue-500 dark:border-blue-400/60 shadow-xl shadow-blue-600/15 dark:shadow-[0_0_40px_-10px_rgba(37,99,235,0.45)]'
                      : 'border border-slate-200 dark:border-white/10 hover:border-blue-400/60 shadow-sm'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {plan.name}
                      </span>
                      {plan.badge && (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-400/30 shrink-0">
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-slate-900 dark:text-white">
                        ₹{plan.price}
                      </span>
                      {plan.mrp > plan.price && (
                        <span className="text-xs line-through text-slate-400 dark:text-slate-500 font-mono">
                          ₹{plan.mrp}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400 font-medium pt-2 border-t border-slate-100 dark:border-white/10">
                      {plan.durationLabel} • {plan.qrCount || 1} QR Tag{(plan.qrCount || 1) > 1 ? 's' : ''}
                    </div>
                  </div>

                  <Link
                    to={primaryCtaPath}
                    className={`w-full inline-flex items-center justify-center py-2.5 px-4 rounded-xl text-xs font-bold transition ${
                      plan.isPopular
                        ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30'
                        : 'bg-slate-50 dark:bg-white/[0.06] hover:bg-blue-600 dark:hover:bg-blue-600 border border-slate-200 dark:border-white/15 hover:border-blue-600 text-slate-800 dark:text-white hover:text-white'
                    }`}
                  >
                    {customer ? 'Manage Plan' : 'Register Now'}
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-6 text-center flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
            <CreditCard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Instant QR activation • Works across all Indian cities</span>
          </div>
        </div>
      </section>

      {/* Driver Stories */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-16 border-t border-slate-200 dark:border-white/[0.08]">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Driver Stories
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-jakarta text-slate-900 dark:text-white tracking-tight">
              Trusted by Everyday Commuters Across India
            </h2>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TESTIMONIALS.map((t, idx) => (
            <Reveal key={t.name} delayMs={idx * 90}>
              <div className="h-full rounded-2xl bg-white dark:bg-[#0b1222]/85 backdrop-blur-xl border border-slate-200 dark:border-white/10 hover:border-blue-400/50 p-6 space-y-4 shadow-sm hover:shadow-lg transition-all duration-300">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-blue-600 text-blue-600 dark:fill-blue-400 dark:text-blue-400" />
                    ))}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-400/30">
                    {t.tag}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </p>

                <div className="flex items-center gap-3 pt-1">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {t.initials}
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {t.name}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.meta}</div>
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Split 2-Column Responsive FAQ */}
      <section id="faq" className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pb-16 pt-8 border-t border-slate-200 dark:border-white/[0.08]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-8">
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-300">
              FAQ
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-jakarta text-slate-900 dark:text-white tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Everything you need to know about privacy-protected scanning, emergency contacts, and sticker activation.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/scan"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/25 transition"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Test QR Scanner</span>
              </Link>
              <Link
                to={primaryCtaPath}
                className="inline-flex items-center px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.1] text-slate-800 dark:text-white text-xs font-bold transition"
              >
                <span>Activate Tag</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-2.5">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className={`rounded-2xl bg-white dark:bg-[#0b1222]/90 backdrop-blur-xl overflow-hidden transition-all ${
                    isOpen
                      ? 'border border-blue-500 dark:border-blue-400/60 shadow-lg shadow-blue-600/10 dark:shadow-[0_0_25px_-8px_rgba(59,130,246,0.4)]'
                      : 'border border-slate-200 dark:border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-slate-900 dark:text-white"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed animate-rt-fade-up">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Radiant Blue-Aura Final CTA */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-[#0e1a36] to-[#070c1a] text-white p-8 sm:p-14 text-center shadow-[0_0_60px_-15px_rgba(37,99,235,0.45)] border border-blue-400/30 space-y-5">
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 bg-blue-500/30 blur-3xl rounded-full pointer-events-none" />

            <div className="relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Bike &amp; Car QR Tags — ₹499</span>
            </div>

            <h2 className="relative z-10 text-2xl sm:text-4xl font-extrabold font-jakarta text-white tracking-tight">
              Protect Your Vehicle &amp; Family Today
            </h2>

            <p className="relative z-10 text-xs sm:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed font-medium">
              Join thousands of Indian drivers using RideTag for instant parking alerts and emergency SOS notifications without sharing their mobile number.
            </p>

            <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                to={primaryCtaPath}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-blue-600/35 transition hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <span>{customer ? 'Go to My Dashboard' : 'Register Your Vehicle'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/scan"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/20 text-white text-xs sm:text-sm font-bold transition hover:-translate-y-0.5"
              >
                <QrCode className="w-4 h-4" />
                <span>Scan Vehicle QR</span>
              </Link>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-center gap-5 pt-2 text-[11px] font-semibold text-blue-200/90">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> Privacy First
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> 3 SOS Contacts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" /> No App Required
              </span>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Responsive Dark Footer */}
      <footer className="relative z-10 bg-slate-950 dark:bg-[#050811] text-slate-300 border-t border-slate-800 dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow shadow-blue-600/30">
                <QrCode className="w-4 h-4" />
              </div>
              <span className="font-extrabold text-lg text-white">
                Ride<b className="text-blue-400 font-extrabold">Tag</b>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Smart vehicle safety QR tags for bikes and cars. Instant parking and emergency alerts with complete number privacy.
            </p>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white font-jakarta">
              Navigation
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-400">
              <li><a href="#cockpit" className="hover:text-blue-400 transition">Home</a></li>
              <li><a href="#features" className="hover:text-blue-400 transition">About</a></li>
              <li><a href="#live-story" className="hover:text-blue-400 transition">Live Demo</a></li>
              <li><a href="#tags" className="hover:text-blue-400 transition">QR Tags</a></li>
              <li><a href="#plans" className="hover:text-blue-400 transition">Plans</a></li>
              <li><a href="#faq" className="hover:text-blue-400 transition">FAQ</a></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white font-jakarta">
              Portal &amp; Actions
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-400">
              <li><Link to="/scan" className="hover:text-blue-400 transition">Scan Vehicle QR</Link></li>
              <li><Link to="/customer/register" className="hover:text-blue-400 transition">Register / Activate QR</Link></li>
              <li><Link to="/customer/login" className="hover:text-blue-400 transition">Customer Login</Link></li>
              {customer && (
                <li><Link to="/customer/dashboard" className="hover:text-blue-400 transition">My Dashboard</Link></li>
              )}
              {adminConsoleUrl && (
                <li>
                  <a
                    href={`${adminConsoleUrl}/admin/login`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-blue-400 transition"
                  >
                    Admin Console
                  </a>
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white font-jakarta">
              Instant Alerts
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-400">
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-blue-400" /> No Parking / Blocking</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-blue-400" /> Emergency SOS (3 Contacts)</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-blue-400" /> Door &amp; Window Open</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-blue-400" /> Headlights ON &amp; Towing</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 dark:border-white/[0.08] py-4 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <div className="font-bold text-slate-300">
              RideTag Smart Vehicle Safety • Privacy-Protected QR Alerts
            </div>
            <div>© {new Date().getFullYear()} RideTag — Vahan Rakshak</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
