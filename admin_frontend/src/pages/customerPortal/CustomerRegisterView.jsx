import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  QrCode,
  UserPlus,
  Sun,
  Moon,
  AlertCircle,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Car,
  Phone,
  Camera,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import { customerApi } from "../../services/customerApi";

const EMERGENCY_RELATIONS = [
  "Father",
  "Mother",
  "Husband",
  "Wife",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Friend",
];

const BLOOD_GROUPS = ["", "A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

const extractScanCode = (raw = "") => {
  const input = String(raw || "").trim();
  if (!input) return "";
  const match = input.match(/\/scan\/([^/?#]+)/i);
  return (match ? decodeURIComponent(match[1]) : input).trim();
};

export default function CustomerRegisterView({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tagFromUrl = extractScanCode(searchParams.get("tag") || "");

  const {
    customer,
    loading: authLoading,
    registerCustomer,
  } = useCustomerAuth();

  const [wizardActive, setWizardActive] = useState(false);
  const [step, setStep] = useState(1); // 1: Account, 2: QR & Vehicle, 3: Emergency Contacts
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Step 1: Account states
  const [accountForm, setAccountForm] = useState({
    full_name: "",
    mobile_number: "",
    email: "",
    password: "",
    confirmPassword: "",
    city: "",
    blood_group: "",
  });
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: QR & Vehicle states
  const [qrInput, setQrInput] = useState(tagFromUrl);
  const [verifiedQr, setVerifiedQr] = useState(null);
  const [verifyingQr, setVerifyingQr] = useState(false);
  const [qrError, setQrError] = useState("");
  const [existingVehicles, setExistingVehicles] = useState([]);
  const [selectedExistingVehicleId, setSelectedExistingVehicleId] = useState("");
  const [vehicleForm, setVehicleForm] = useState({
    vehicle_number: "",
    vehicle_type: "Car",
    vehicle_model: "",
  });
  const [savedVehicleDone, setSavedVehicleDone] = useState(false);

  // Camera scanning for Step 2
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNote, setCameraNote] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  // Step 3: Emergency Contacts states
  const emptyContact = () => ({
    full_name: "",
    mobile_number: "",
    relationship: "Friend",
  });
  const [existingContactsCount, setExistingContactsCount] = useState(0);
  const [contacts, setContacts] = useState([emptyContact()]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    if (step !== 2) {
      stopCamera();
    }
  }, [step, stopCamera]);

  const verifyQrCode = useCallback(
    async (rawCode) => {
      const code = extractScanCode(rawCode);
      if (!code) {
        setQrError("Please enter or scan a QR sticker code (e.g. RT-10001)");
        return null;
      }
      setVerifyingQr(true);
      setQrError("");
      try {
        const res = await customerApi.verifyQr(code);
        if (res?.data) {
          setVerifiedQr(res.data);
          setQrInput(res.data.tagCode);
          stopCamera();
          return res.data;
        }
      } catch (err) {
        setVerifiedQr(null);
        setQrError(err.message || "Unable to verify QR code");
      } finally {
        setVerifyingQr(false);
      }
      return null;
    },
    [stopCamera]
  );

  // Auto-verify QR if passed via ?tag=RT-10001
  useEffect(() => {
    if (tagFromUrl) {
      setQrInput(tagFromUrl);
      verifyQrCode(tagFromUrl);
    }
  }, [tagFromUrl, verifyQrCode]);

  const loadExistingCustomerAssets = useCallback(async () => {
    try {
      const res = await customerApi.dashboard.get();
      setExistingVehicles(res?.data?.vehicles || []);
      setExistingContactsCount(res?.data?.emergencyContacts?.length || 0);
    } catch {
      // Ignore if fresh account
    }
  }, []);

  // Handle already logged-in customer landing on /customer/register
  useEffect(() => {
    if (authLoading || wizardActive) return;
    if (customer) {
      if (tagFromUrl) {
        setWizardActive(true);
        setStep(2);
        loadExistingCustomerAssets();
      } else {
        navigate("/customer/dashboard", { replace: true });
      }
    }
  }, [authLoading, customer, wizardActive, tagFromUrl, navigate, loadExistingCustomerAssets]);

  const startCamera = async () => {
    setQrError("");
    setCameraNote("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraNote("Camera is unavailable on this browser. Enter QR code manually.");
      return;
    }
    if (!("BarcodeDetector" in window)) {
      setCameraNote(
        "Live camera QR decoding is not supported on this browser. Type/paste the QR code instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);

      const scanFrame = async () => {
        if (!streamRef.current) return;
        const video = videoRef.current;
        if (video && video.readyState >= 2) {
          try {
            const barcodes = await detector.detect(video);
            if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
              const rawVal = barcodes[0].rawValue;
              setQrInput(extractScanCode(rawVal));
              await verifyQrCode(rawVal);
              return;
            }
          } catch {
            // Continue scanning
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      stopCamera();
      setCameraNote(err.message || "Could not access camera.");
    }
  };

  // STEP 1 SUBMIT
  const handleStep1Submit = async (e) => {
    e.preventDefault();
    setError("");

    if (accountForm.password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    if (accountForm.password !== accountForm.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setSubmitting(true);
    setWizardActive(true);
    try {
      await registerCustomer({
        full_name: accountForm.full_name,
        mobile_number: accountForm.mobile_number,
        email: accountForm.email,
        password: accountForm.password,
        city: accountForm.city,
        blood_group: accountForm.blood_group,
      });
      setExistingVehicles([]);
      setExistingContactsCount(0);
      setStep(2);
    } catch (err) {
      setWizardActive(false);
      setError(err.message || "Failed to register account");
    } finally {
      setSubmitting(false);
    }
  };

  // STEP 2 SUBMIT
  const handleStep2Submit = async (e) => {
    e.preventDefault();
    setError("");
    setQrError("");

    let tagCodeToLink = verifiedQr?.tagCode || "";
    if (!tagCodeToLink && qrInput.trim()) {
      const checked = await verifyQrCode(qrInput);
      if (!checked) return;
      tagCodeToLink = checked.tagCode;
    }

    if (!selectedExistingVehicleId && !vehicleForm.vehicle_number.trim()) {
      setError("Please enter your vehicle number or click 'Skip for Now'");
      return;
    }

    setSubmitting(true);
    try {
      if (selectedExistingVehicleId) {
        await customerApi.vehicles.update(selectedExistingVehicleId, {
          ...(tagCodeToLink ? { tagCode: tagCodeToLink } : {}),
        });
      } else {
        await customerApi.vehicles.add({
          vehicle_number: vehicleForm.vehicle_number,
          vehicle_type: vehicleForm.vehicle_type,
          vehicle_model: vehicleForm.vehicle_model,
          ...(tagCodeToLink ? { tagCode: tagCodeToLink } : {}),
        });
      }
      setSavedVehicleDone(true);
      if (existingContactsCount >= 3) {
        navigate("/customer/dashboard", { replace: true });
      } else {
        setStep(3);
      }
    } catch (err) {
      setError(err.message || "Failed to save vehicle & QR details");
    } finally {
      setSubmitting(false);
    }
  };

  // STEP 3 SUBMIT
  const handleStep3Submit = async (e) => {
    e.preventDefault();
    setError("");

    const remainingSlots = Math.max(0, 3 - existingContactsCount);
    const validContacts = contacts
      .filter((c) => c.full_name.trim() && c.mobile_number.trim())
      .slice(0, remainingSlots);

    if (validContacts.length === 0) {
      navigate("/customer/dashboard", { replace: true });
      return;
    }

    setSubmitting(true);
    try {
      for (let i = 0; i < validContacts.length; i++) {
        await customerApi.emergencyContacts.add({
          ...validContacts[i],
          is_primary: existingContactsCount === 0 && i === 0,
        });
      }
      navigate("/customer/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Failed to save emergency contacts");
    } finally {
      setSubmitting(false);
    }
  };

  const remainingContactSlots = Math.max(0, 3 - existingContactsCount);
  const stepsMeta = [
    { num: 1, label: "Create Account", icon: UserPlus },
    { num: 2, label: "QR & Vehicle", icon: Car },
    { num: 3, label: "Emergency Contacts", icon: Phone },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0c0f17] flex flex-col justify-between p-4 sm:p-6 transition-colors">
      {/* Header */}
      <div className="max-w-4xl w-full mx-auto flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-grotesk font-black flex items-center justify-center shadow-sm shadow-blue-500/20">
            <QrCode className="w-4 h-4" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-grotesk font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
              Ride<b className="text-blue-600 font-extrabold">Tag</b>
            </span>
            <span className="text-[11px] font-grotesk font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
              Customer
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {customer ? (
            <Link
              to="/customer/dashboard"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#141824] text-xs font-bold font-grotesk text-blue-600 dark:text-blue-400 hover:border-blue-500 transition"
            >
              Open Dashboard
            </Link>
          ) : (
            <Link
              to="/customer/login"
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#141824] text-xs font-bold font-grotesk text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              Customer Login
            </Link>
          )}
          <button
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#22293e] hover:border-blue-500 bg-white dark:bg-[#141824] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>
        </div>
      </div>

      {/* Main Wizard Card */}
      <div className="w-full max-w-2xl mx-auto my-6">
        <div className="admin-card p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 font-grotesk">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Quick 3-Step Setup</span>
              </div>
              <h1 className="text-2xl font-extrabold font-grotesk text-slate-900 dark:text-white mt-0.5">
                {step === 1
                  ? "Step 1: Account Setup"
                  : step === 2
                  ? "Step 2: Scan QR & Vehicle Details"
                  : "Step 3: Emergency Contacts"}
              </h1>
            </div>
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-bold font-grotesk text-slate-500 hover:text-blue-600 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Website</span>
            </Link>
          </div>

          {/* 3-Step Progress Stepper */}
          <div className="grid grid-cols-3 gap-2">
            {stepsMeta.map((s) => {
              const isCompleted = step > s.num || (s.num === 2 && savedVehicleDone);
              const isCurrent = step === s.num;
              return (
                <div
                  key={s.num}
                  className={`p-2.5 rounded-xl border text-xs font-grotesk flex items-center gap-2 transition ${
                    isCurrent
                      ? "border-blue-600 bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-bold"
                      : isCompleted
                      ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-bold"
                      : "border-slate-200 dark:border-[#1e2436] text-slate-400"
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold shrink-0 ${
                      isCurrent
                        ? "bg-blue-600 text-white"
                        : isCompleted
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 dark:bg-[#1e2436] text-slate-500"
                    }`}
                  >
                    {isCompleted && !isCurrent ? "✓" : s.num}
                  </div>
                  <span className="truncate hidden sm:inline">{s.label}</span>
                  <span className="truncate sm:hidden text-[11px]">
                    {s.num === 1 ? "Account" : s.num === 2 ? "QR & Car" : "SOS"}
                  </span>
                </div>
              );
            })}
          </div>

          {/* QR Pre-linked Banner when arriving from /scan/:code */}
          {tagFromUrl && step === 1 && (
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-xs flex items-center gap-2">
              <QrCode className="w-4 h-4 shrink-0 text-blue-600" />
              <span>
                Activating QR Sticker <strong className="font-mono">{tagFromUrl}</strong>. Create your account below (or sign in as an existing customer) to link it in Step 2.
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: NEW CUSTOMER ACCOUNT CREATION */}
          {step === 1 && (
            <form onSubmit={handleStep1Submit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={accountForm.full_name}
                    onChange={(e) =>
                      setAccountForm({ ...accountForm, full_name: e.target.value })
                    }
                    placeholder="e.g. Rahul Sharma"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    value={accountForm.mobile_number}
                    onChange={(e) =>
                      setAccountForm({ ...accountForm, mobile_number: e.target.value })
                    }
                    placeholder="e.g. 9876543210"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Password * (min 6 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={accountForm.password}
                      onChange={(e) =>
                        setAccountForm({ ...accountForm, password: e.target.value })
                      }
                      placeholder="Create password"
                      className="w-full pl-3.5 pr-9 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={accountForm.confirmPassword}
                    onChange={(e) =>
                      setAccountForm({
                        ...accountForm,
                        confirmPassword: e.target.value,
                      })
                    }
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                    required
                    minLength={6}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={accountForm.email}
                    onChange={(e) =>
                      setAccountForm({ ...accountForm, email: e.target.value })
                    }
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={accountForm.city}
                      onChange={(e) =>
                        setAccountForm({ ...accountForm, city: e.target.value })
                      }
                      placeholder="Pune"
                      className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Blood Group
                    </label>
                    <select
                      value={accountForm.blood_group}
                      onChange={(e) =>
                        setAccountForm({
                          ...accountForm,
                          blood_group: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg || "none"} value={bg}>
                          {bg || "Select"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full admin-btn-primary py-3 text-sm font-bold font-grotesk"
              >
                <span>
                  {submitting
                    ? "Please wait..."
                    : "Create Account & Next: Add QR / Vehicle"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-2 border-t border-slate-100 dark:border-[#1e2436] text-center text-xs text-slate-500 dark:text-slate-400">
                Existing customer?{" "}
                <Link
                  to={
                    tagFromUrl
                      ? `/customer/login?tag=${encodeURIComponent(tagFromUrl)}`
                      : "/customer/login"
                  }
                  className="text-blue-600 dark:text-blue-400 font-bold hover:underline"
                >
                  Login here
                </Link>
              </div>
            </form>
          )}

          {/* STEP 2: SCAN/VERIFY QR & ADD VEHICLE */}
          {step === 2 && (
            <form onSubmit={handleStep2Submit} className="space-y-5">
              {/* QR Scanner / Verification Card */}
              <div className="p-4 rounded-xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs font-bold font-grotesk uppercase tracking-wider text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                    <QrCode className="w-4 h-4" />
                    <span>Scan or Enter QR Sticker (Optional)</span>
                  </div>
                  <button
                    type="button"
                    onClick={cameraActive ? stopCamera : startCamera}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-xs font-bold font-grotesk inline-flex items-center gap-1.5 hover:border-blue-500 self-start"
                  >
                    <Camera className="w-3.5 h-3.5 text-blue-600" />
                    <span>{cameraActive ? "Stop Camera" : "Scan With Camera"}</span>
                  </button>
                </div>

                {verifiedQr ? (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-mono">{verifiedQr.tagCode}</span>
                      <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/80 dark:bg-[#151926] border border-emerald-200 dark:border-emerald-800">
                        Verified &amp; Available
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifiedQr(null);
                        setQrInput("");
                        setQrError("");
                      }}
                      className="text-xs text-slate-500 hover:text-rose-600 font-semibold"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={qrInput}
                      onChange={(e) => setQrInput(e.target.value.toUpperCase())}
                      placeholder="Enter QR sticker code (e.g. RT-10001)"
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => verifyQrCode(qrInput)}
                      disabled={verifyingQr || !qrInput.trim()}
                      className="admin-btn-primary text-xs py-2 px-4"
                    >
                      {verifyingQr ? "Checking..." : "Verify QR"}
                    </button>
                  </div>
                )}

                {cameraActive && (
                  <div className="relative rounded-xl overflow-hidden border border-blue-300 dark:border-blue-800 bg-black">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="w-full max-h-52 object-cover"
                    />
                    <div className="absolute bottom-2 left-2 right-2 text-center text-[11px] font-semibold text-white bg-black/65 rounded-lg py-1 px-2">
                      Point camera at the RideTag QR sticker
                    </div>
                  </div>
                )}

                {cameraNote && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                    {cameraNote}
                  </p>
                )}

                {qrError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                    {qrError}
                  </div>
                )}
              </div>

              {/* Existing vehicle selector if logged-in customer already has unlinked vehicles */}
              {existingVehicles.some((v) => !v.tagCode) && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300">
                    Link to an Existing Vehicle (or enter a new vehicle below)
                  </label>
                  <select
                    value={selectedExistingVehicleId}
                    onChange={(e) => setSelectedExistingVehicleId(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                  >
                    <option value="">-- Add a New Vehicle --</option>
                    {existingVehicles
                      .filter((v) => !v.tagCode)
                      .map((v) => (
                        <option key={v._id} value={v._id}>
                          {v.vehicle_number} ({v.vehicle_type} {v.vehicle_model})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* New Vehicle Inputs */}
              {!selectedExistingVehicleId && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Vehicle Number *
                    </label>
                    <input
                      type="text"
                      value={vehicleForm.vehicle_number}
                      onChange={(e) =>
                        setVehicleForm({
                          ...vehicleForm,
                          vehicle_number: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="MH12AB1234"
                      className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Vehicle Type
                    </label>
                    <select
                      value={vehicleForm.vehicle_type}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, vehicle_type: e.target.value })
                      }
                      className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                    >
                      <option value="Car">Car</option>
                      <option value="Bike">Bike</option>
                      <option value="Scooter">Scooter</option>
                      <option value="SUV">SUV</option>
                      <option value="Auto">Auto</option>
                      <option value="Commercial">Commercial</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 mb-1">
                      Model
                    </label>
                    <input
                      type="text"
                      value={vehicleForm.vehicle_model}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, vehicle_model: e.target.value })
                      }
                      placeholder="Swift / Activa 6G"
                      className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (existingContactsCount >= 3) {
                      navigate("/customer/dashboard", { replace: true });
                    } else {
                      setStep(3);
                    }
                  }}
                  className="admin-btn-secondary text-xs py-2.5 px-4"
                >
                  Skip for Now
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="admin-btn-primary text-xs py-2.5 px-6 font-bold font-grotesk"
                >
                  <span>{submitting ? "Saving..." : "Save Vehicle & Next: SOS Contacts"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: EMERGENCY CONTACTS */}
          {step === 3 && (
            <form onSubmit={handleStep3Submit} className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add up to <strong>{remainingContactSlots}</strong> emergency family/friend contact(s) ({existingContactsCount}/3 already configured). You can also manage Bill, PUC &amp; Insurance documents inside your Dashboard.
                </p>
                {contacts.length < remainingContactSlots && (
                  <button
                    type="button"
                    onClick={() => setContacts((prev) => [...prev, emptyContact()])}
                    className="inline-flex items-center gap-1 text-xs font-bold font-grotesk text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Another</span>
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {contacts.map((ec, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/60 dark:bg-[#141824] space-y-2"
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                      <span>
                        Emergency Contact #{existingContactsCount + idx + 1}{" "}
                        {existingContactsCount === 0 && idx === 0 ? "(Primary)" : ""}
                      </span>
                      {contacts.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setContacts((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-rose-500 hover:text-rose-600 inline-flex items-center gap-0.5"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={ec.full_name}
                        onChange={(e) => {
                          const next = [...contacts];
                          next[idx] = { ...next[idx], full_name: e.target.value };
                          setContacts(next);
                        }}
                        placeholder="Contact name"
                        className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                      />
                      <input
                        type="text"
                        value={ec.mobile_number}
                        onChange={(e) => {
                          const next = [...contacts];
                          next[idx] = { ...next[idx], mobile_number: e.target.value };
                          setContacts(next);
                        }}
                        placeholder="9876543211"
                        className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] font-mono"
                      />
                      <select
                        value={ec.relationship}
                        onChange={(e) => {
                          const next = [...contacts];
                          next[idx] = { ...next[idx], relationship: e.target.value };
                          setContacts(next);
                        }}
                        className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926]"
                      >
                        {EMERGENCY_RELATIONS.map((rel) => (
                          <option key={rel} value={rel}>
                            {rel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/customer/dashboard", { replace: true })}
                  className="admin-btn-secondary text-xs py-2.5 px-4"
                >
                  Skip &amp; Go to Dashboard
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="admin-btn-primary text-xs py-2.5 px-6 font-bold font-grotesk"
                >
                  <span>
                    {submitting ? "Saving..." : "Finish & Open Customer Dashboard"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="text-center text-[11px] text-slate-400 dark:text-slate-500">
        RideTag Customer Portal • 3-Step Guided Onboarding
      </div>
    </div>
  );
}
