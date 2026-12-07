import React, { useState, useEffect } from 'react';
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
  CheckCircle2,
  Plus,
  Trash2,
  Sun,
  Moon,
  ArrowRight,
  ChevronDown,
  Lock,
  Smartphone,
  Users
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { useCustomerAuth } from '../../context/CustomerAuthContext';

const EMERGENCY_RELATIONS = [
  'Father',
  'Mother',
  'Husband',
  'Wife',
  'Son',
  'Daughter',
  'Brother',
  'Sister',
  'Friend'
];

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

const FEATURES = [
  {
    icon: Ban,
    title: 'No Parking / Blocking Alert',
    desc: 'Anyone blocked by your vehicle can scan the QR sticker and alert or call you in seconds without knowing your phone number.',
    color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/50'
  },
  {
    icon: AlertTriangle,
    title: 'Emergency SOS (3 Family Contacts)',
    desc: 'In road emergencies or accidents, bystanders can immediately reach you and up to 3 registered family contacts.',
    color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-900/50'
  },
  {
    icon: DoorOpen,
    title: 'Door & Window Open Alerts',
    desc: 'Left a car door unlocked or window rolled down? Passersby can notify you before theft or rain damage occurs.',
    color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900/50'
  },
  {
    icon: Lightbulb,
    title: 'Headlights Left ON',
    desc: 'Prevent dead batteries in parking lots with instant alerts when your vehicle lights remain switched on.',
    color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-900/50'
  },
  {
    icon: ShieldAlert,
    title: 'Towing Warning Alert',
    desc: 'Receive urgent notification if traffic authorities are about to tow your vehicle so you can move it in time.',
    color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-900/50'
  },
  {
    icon: Lock,
    title: '100% Privacy Protected',
    desc: 'Never stick your personal mobile number on the windshield. RideTag masks your contact details on every scan.',
    color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/50'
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
    a: 'You can add up to 3 emergency family/friend contacts while registering or updating your vehicle profile.'
  },
  {
    q: 'Can I link a QR sticker I already bought from a RideTag seller or garage?',
    a: 'Yes! Enter your sticker code (for example RT-10001) in the registration form below, or leave it blank to register your profile first.'
  }
];

const PREVIEW_REASONS = [
  { key: 'no_parking', label: 'No Parking', icon: Ban },
  { key: 'emergency_alert', label: 'Emergency Alert', icon: AlertTriangle },
  { key: 'door_open', label: 'Door Open', icon: DoorOpen }
];

export default function CustomerWebsiteView({ theme, onToggleTheme }) {
  const { customer } = useCustomerAuth();
  const [plans, setPlans] = useState(FALLBACK_PLANS);
  const [previewReason, setPreviewReason] = useState('no_parking');
  const [openFaq, setOpenFaq] = useState(0);

  const emptyContact = () => ({
    full_name: '',
    mobile_number: '',
    relationship: 'Friend'
  });

  const [form, setForm] = useState({
    full_name: '',
    mobile_number: '',
    email: '',
    city: '',
    blood_group: '',
    vehicle_number: '',
    vehicle_type: 'Car',
    vehicle_model: '',
    tagCode: '',
    emergency_contacts: [emptyContact()]
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [registeredResult, setRegisteredResult] = useState(null);

  useEffect(() => {
    adminApi.publicWebsite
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

  const scrollToRegister = () => {
    const el = document.getElementById('register');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const cleanedContacts = (form.emergency_contacts || [])
        .filter((ec) => ec.full_name.trim() || ec.mobile_number.trim())
        .slice(0, 3);
      const res = await adminApi.publicWebsite.registerCustomer({
        ...form,
        emergency_contacts: cleanedContacts
      });
      setRegisteredResult(res.data);
      setForm({
        full_name: '',
        mobile_number: '',
        email: '',
        city: '',
        blood_group: '',
        vehicle_number: '',
        vehicle_type: 'Car',
        vehicle_model: '',
        tagCode: '',
        emergency_contacts: [emptyContact()]
      });
    } catch (err) {
      setFormError(err.message || 'Registration failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0c0f17] text-slate-800 dark:text-slate-100 transition-colors">
      {/* Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-[#0c0f17]/90 backdrop-blur-md border-b border-slate-200 dark:border-[#1e2436]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-grotesk font-black flex items-center justify-center shadow-sm shadow-blue-500/20">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-grotesk font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
                Ride<b className="text-blue-600 font-extrabold">Tag</b>
              </span>
              <span className="hidden sm:inline-block text-[10px] font-grotesk font-bold uppercase tracking-wider text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-full">
                Vahan Rakshak
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-bold font-grotesk text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              How It Works
            </a>
            <a href="#plans" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              Plans
            </a>
            <a href="#register" className="hover:text-blue-600 dark:hover:text-blue-400 transition">
              Register
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/scan"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#141824] text-xs font-bold font-grotesk text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              <QrCode className="w-3.5 h-3.5 text-blue-600" />
              <span>Scan QR</span>
            </Link>

            {customer ? (
              <Link
                to="/customer/dashboard"
                className="admin-btn-primary py-2 px-3.5 text-xs font-bold font-grotesk"
              >
                <span>My Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/customer/login"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#141824] text-xs font-bold font-grotesk text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
                >
                  <span>Login</span>
                </Link>
                <Link
                  to="/customer/register"
                  className="admin-btn-primary py-2 px-3.5 text-xs font-bold font-grotesk"
                >
                  <span>Register</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}

            <button
              onClick={onToggleTheme}
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#141824] flex items-center justify-center text-slate-600 dark:text-slate-300"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-14 sm:pb-18">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-bold font-grotesk">
              <ShieldCheck className="w-4 h-4" />
              <span>Smart QR Safety Shield for Every Indian Vehicle</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold font-grotesk text-slate-900 dark:text-white leading-tight">
              Protect Your Vehicle &amp; Family Without Sharing Your Phone Number
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Stick a RideTag QR on your car, bike, or scooter. If your vehicle is in a no-parking zone, a door is left open, or there is a roadside emergency, anyone can scan &amp; call you privately in seconds.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={scrollToRegister}
                className="admin-btn-primary py-3 px-6 text-sm font-bold font-grotesk"
              >
                <span>Register Your Vehicle</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/scan"
                className="admin-btn-secondary py-3 px-5 text-sm font-bold font-grotesk"
              >
                <QrCode className="w-4 h-4 text-blue-600" />
                <span>Scan a Vehicle QR</span>
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              {[
                { icon: Lock, label: 'Masked Number Privacy' },
                { icon: Users, label: 'Up to 3 SOS Contacts' },
                { icon: Smartphone, label: 'No App Required' },
                { icon: Car, label: 'Car, Bike & Fleet Ready' }
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-2.5 rounded-xl bg-white dark:bg-[#121622] border border-slate-200 dark:border-[#1e2436] flex items-center gap-2 text-[11px] font-bold font-grotesk text-slate-700 dark:text-slate-300"
                >
                  <item.icon className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Sticker Preview Card */}
          <div className="lg:col-span-5">
            <div className="admin-card p-5 sm:p-6 shadow-xl space-y-4 border-blue-200/80 dark:border-blue-900/50">
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 text-white flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full inline-block font-grotesk">
                    Live Scan Demo • RT-10001
                  </div>
                  <div className="text-xl font-black font-mono tracking-wider mt-1.5">
                    MH 12 AB 1234
                  </div>
                  <div className="text-xs text-blue-100">
                    Protected by RideTag • Phone Masked
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-white text-blue-700 flex items-center justify-center shrink-0">
                  <QrCode className="w-7 h-7" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 font-grotesk">
                  What an unknown scanner sees:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PREVIEW_REASONS.map((r) => {
                    const active = previewReason === r.key;
                    return (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => setPreviewReason(r.key)}
                        className={`p-2.5 rounded-xl border text-center transition text-xs font-bold font-grotesk flex flex-col items-center gap-1.5 ${
                          active
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-[#22293e] text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        <r.icon className="w-4 h-4" />
                        <span>{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300">
                  <PhoneCall className="w-4 h-4" />
                  <span>
                    {previewReason === 'emergency_alert'
                      ? 'Alerts Owner + 3 Emergency Contacts'
                      : previewReason === 'door_open'
                      ? 'Instant Door/Window Alert + Call Owner'
                      : 'Instant Wrong Parking Alert + Call Owner'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-slate-200 dark:border-[#1e2436]">
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 font-grotesk">
            Smart Safety Features
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold font-grotesk text-slate-900 dark:text-white">
            Built for Everyday Parking &amp; Road Emergencies
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="admin-card p-5 space-y-3 hover:border-blue-300 dark:hover:border-blue-800">
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${f.color}`}>
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                {f.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-slate-200 dark:border-[#1e2436]">
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 font-grotesk">
            3 Simple Steps
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold font-grotesk text-slate-900 dark:text-white">
            How RideTag Works
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              step: '01',
              title: 'Register Vehicle & 3 SOS Contacts',
              desc: 'Create your vehicle profile with blood group, vehicle number, and up to 3 emergency family contacts.'
            },
            {
              step: '02',
              title: 'Stick QR on Windshield / Helmet',
              desc: 'Link your RideTag QR sticker to your vehicle and paste the weatherproof QR on your car or two-wheeler.'
            },
            {
              step: '03',
              title: 'Anyone Scans → You Get Alert & Call',
              desc: 'When someone scans your QR and picks No Parking, Door Open, or Emergency Alert, you receive an instant call.'
            }
          ].map((item) => (
            <div key={item.step} className="admin-card p-5 space-y-2.5">
              <span className="inline-block font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                STEP {item.step}
              </span>
              <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Plans Section */}
      <section id="plans" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-slate-200 dark:border-[#1e2436]">
        <div className="text-center max-w-2xl mx-auto mb-8 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 font-grotesk">
            Protection Plans
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold font-grotesk text-slate-900 dark:text-white">
            Affordable Plans for Every Rider &amp; Family
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {plans.map((plan) => (
            <div
              key={plan.code}
              className={`admin-card p-5 flex flex-col justify-between space-y-4 ${
                plan.isPopular ? 'border-blue-500 ring-2 ring-blue-500/20' : ''
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-grotesk font-extrabold text-sm text-slate-900 dark:text-white">
                    {plan.name}
                  </span>
                  {plan.badge && (
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-2 pt-1">
                  <span className="text-2xl font-black font-grotesk text-slate-900 dark:text-white">
                    ₹{plan.price}
                  </span>
                  {plan.mrp > plan.price && (
                    <span className="text-xs line-through text-slate-400 font-mono">
                      ₹{plan.mrp}
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {plan.durationLabel} • {plan.qrCount || 1} QR Tag{(plan.qrCount || 1) > 1 ? 's' : ''}
                </div>
              </div>

              <button
                type="button"
                onClick={scrollToRegister}
                className={
                  plan.isPopular
                    ? 'w-full admin-btn-primary text-xs py-2 font-bold font-grotesk'
                    : 'w-full admin-btn-secondary text-xs py-2 font-bold font-grotesk'
                }
              >
                Register Now
              </button>
            </div>
          ))}
        </div>
      </section>


      {/* FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 border-t border-slate-200 dark:border-[#1e2436]">
        <div className="text-center mb-6">
          <h2 className="text-xl sm:text-2xl font-extrabold font-grotesk text-slate-900 dark:text-white">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-2.5">
          {FAQS.map((faq, idx) => (
            <div key={faq.q} className="admin-card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 text-xs sm:text-sm font-bold font-grotesk text-slate-900 dark:text-white"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <div className="px-4 pb-3.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-[#1e2436] py-6 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="font-grotesk font-bold text-slate-700 dark:text-slate-300">
            RideTag Smart Vehicle Safety • Privacy-Protected QR Alerts
          </div>
          <div className="flex items-center gap-4 font-grotesk font-semibold">
            <a href="#features" className="hover:text-blue-600">
              Features
            </a>
            <a href="#plans" className="hover:text-blue-600">
              Plans
            </a>
            <Link to="/scan" className="hover:text-blue-600">
              Scan Vehicle QR
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
