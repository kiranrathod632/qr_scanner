import React, { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  QrCode,
  Lock,
  Mail,
  Eye,
  EyeOff,
  Sun,
  Moon,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  KeyRound,
  ArrowLeft,
} from "lucide-react";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import { customerApi } from "../../services/customerApi";

export default function CustomerLoginView({ theme, onToggleTheme }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tagFromUrl = (searchParams.get("tag") || "").trim();

  const { customer, loading: authLoading, loginCustomer } = useCustomerAuth();

  const [forgotMode, setForgotMode] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Forgot password fields
  const [resetPhone, setResetPhone] = useState("");
  const [resetName, setResetName] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // If already logged in on visit, redirect appropriately
  useEffect(() => {
    if (authLoading) return;
    if (customer) {
      if (tagFromUrl) {
        navigate(`/customer/register?tag=${encodeURIComponent(tagFromUrl)}`, {
          replace: true,
        });
      } else {
        navigate("/customer/dashboard", { replace: true });
      }
    }
  }, [authLoading, customer, tagFromUrl, navigate]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await loginCustomer(identifier, password);
      if (tagFromUrl) {
        navigate(`/customer/register?tag=${encodeURIComponent(tagFromUrl)}`, {
          replace: true,
        });
      } else {
        navigate("/customer/dashboard", { replace: true });
      }
    } catch (err) {
      if (err.code === "PASSWORD_NOT_SET") {
        setResetPhone(identifier.includes("@") ? "" : identifier);
      }
      setError(err.message || "Invalid login credentials");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (resetPassword.length < 6) {
      setError("New password must be at least 6 characters");
      return;
    }
    if (resetPassword !== resetConfirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      const res = await customerApi.auth.forgotPassword({
        mobile_number: resetPhone,
        full_name: resetName,
        new_password: resetPassword,
      });
      setIdentifier(resetPhone);
      setPassword("");
      setResetName("");
      setResetPassword("");
      setResetConfirmPassword("");
      setForgotMode(false);
      setSuccessMsg(res.message || "Password updated successfully. Please sign in.");
    } catch (err) {
      setError(err.message || "Failed to reset password");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0c0f17] flex flex-col justify-between p-4 sm:p-6 transition-colors">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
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
          <Link
            to={
              tagFromUrl
                ? `/customer/register?tag=${encodeURIComponent(tagFromUrl)}`
                : "/customer/register"
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#141824] text-xs font-bold font-grotesk text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
          >
            Register
          </Link>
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

      <div className="w-full max-w-md mx-auto my-8">
        <div className="admin-card p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="space-y-1.5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              {forgotMode ? (
                <KeyRound className="w-6 h-6" />
              ) : (
                <ShieldCheck className="w-6 h-6" />
              )}
            </div>
            <h1 className="text-2xl font-extrabold font-grotesk text-slate-900 dark:text-white">
              {forgotMode ? "Forgot Password" : "Customer Portal Login"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {forgotMode
                ? "Verify your registered mobile number & full name to set a new password."
                : "Sign in to access your vehicles, emergency contacts, and Bill / PUC / Insurance vault."}
            </p>
          </div>

          {tagFromUrl && !forgotMode && (
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-xs flex items-center gap-2">
              <QrCode className="w-4 h-4 shrink-0 text-blue-600" />
              <span>
                Sign in to link QR sticker <strong className="font-mono">{tagFromUrl}</strong> to your vehicle.
              </span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!forgotMode ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Mobile Number or Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="9876543210 or you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full admin-btn-primary py-3 text-sm font-bold font-grotesk"
              >
                {submitting ? "Signing in..." : "Sign In"}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setError("");
                    setSuccessMsg("");
                    if (identifier && !identifier.includes("@")) {
                      setResetPhone(identifier);
                    }
                  }}
                  className="text-xs font-bold font-grotesk text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Registered Mobile Number *
                </label>
                <input
                  type="text"
                  value={resetPhone}
                  onChange={(e) => setResetPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Registered Full Name *
                </label>
                <input
                  type="text"
                  value={resetName}
                  onChange={(e) => setResetName(e.target.value)}
                  placeholder="Exact full name on your account"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  New Password * (min 6 chars)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Confirm New Password *
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                  required
                  minLength={6}
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full admin-btn-primary py-3 text-sm font-bold font-grotesk"
              >
                {submitting ? "Updating Password..." : "Reset Password"}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setError("");
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold font-grotesk text-slate-500 hover:text-blue-600"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Login</span>
                </button>
              </div>
            </form>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-[#1e2436] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-blue-600">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Website</span>
            </Link>
            <Link
              to={
                tagFromUrl
                  ? `/customer/register?tag=${encodeURIComponent(tagFromUrl)}`
                  : "/customer/register"
              }
              className="text-blue-600 dark:text-blue-400 font-bold hover:underline"
            >
              New customer? Register here
            </Link>
          </div>
        </div>
      </div>

      <div className="text-center text-[11px] text-slate-400 dark:text-slate-500">
        RideTag Customer Portal • Protected Vehicle &amp; Document Access
      </div>
    </div>
  );
}
