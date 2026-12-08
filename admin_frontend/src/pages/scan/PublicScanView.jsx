import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  QrCode,
  PhoneCall,
  AlertTriangle,
  Ban,
  DoorOpen,
  Lightbulb,
  ShieldAlert,
  MapPin,
  CheckCircle2,
  Sun,
  Moon,
  Car,
  ShieldCheck,
  ArrowRight,
  Camera,
  Upload,
  X
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { customerApi } from '../../services/customerApi';
import {
  openCameraStream,
  createVideoQrDetector,
  decodeQrFromImageFile,
  extractQrTagCode
} from '../../utils/qrCameraScanner';

const OPTION_ICONS = {
  no_parking: Ban,
  emergency_alert: AlertTriangle,
  door_open: DoorOpen,
  lights_on: Lightbulb,
  towing_warning: ShieldAlert
};

const OPTION_STYLES = {
  high: 'border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300',
  normal: 'border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300',
  low: 'border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300'
};

export default function PublicScanView({ theme, onToggleTheme }) {
  const { code: paramCode } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const resolvedCode = (paramCode || searchParams.get('code') || '').trim();

  const [manualCode, setManualCode] = useState(resolvedCode);
  const [loading, setLoading] = useState(Boolean(resolvedCode));
  const [error, setError] = useState('');
  const [tagInfo, setTagInfo] = useState(null);

  const [selectedKey, setSelectedKey] = useState('');
  const [locationText, setLocationText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [callResult, setCallResult] = useState(null);
  const [canClaimTag, setCanClaimTag] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileInputRef = useRef(null);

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
    if (resolvedCode) {
      stopCamera();
    }
  }, [resolvedCode, stopCamera]);

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await openCameraStream();
      streamRef.current = stream;
      setCameraActive(true);

      const detect = createVideoQrDetector();
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);

      let busy = false;
      let lastCheck = 0;
      const scanFrame = async (ts) => {
        if (!streamRef.current) return;
        const video = videoRef.current;
        if (!busy && video && video.readyState >= 2 && ts - lastCheck >= 120) {
          busy = true;
          lastCheck = ts;
          try {
            const rawVal = await detect(video);
            if (rawVal) {
              const code = extractQrTagCode(rawVal);
              if (code) {
                stopCamera();
                setManualCode(code);
                navigate(`/scan/${encodeURIComponent(code)}`);
                return;
              }
            }
          } catch {
            // Continue scanning next frame
          } finally {
            busy = false;
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      stopCamera();
      setCameraError(err.message || 'Could not access camera. Please allow camera permission or enter code manually.');
    }
  };

  const handleImageScan = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCameraError('');
    try {
      const rawVal = await decodeQrFromImageFile(file);
      const code = extractQrTagCode(rawVal || '');
      if (!code) {
        setCameraError('No RideTag QR code found in the selected image. Try a clearer photo.');
        return;
      }
      stopCamera();
      setManualCode(code);
      navigate(`/scan/${encodeURIComponent(code)}`);
    } catch (err) {
      setCameraError(err.message || 'Could not scan QR from image.');
    }
  };

  const loadTagInfo = useCallback(async (tagCode) => {
    if (!tagCode) return;
    setLoading(true);
    setError('');
    setTagInfo(null);
    setCallResult(null);
    setSelectedKey('');
    setCanClaimTag(false);
    try {
      const res = await adminApi.publicScan.getTagInfo(tagCode);
      setTagInfo(res.data);
      const firstOpt = res.data?.options?.[0]?.key || '';
      setSelectedKey(firstOpt);

      if (res.data && !res.data.isActive && !res.data.isBlocked && res.data.tagCode) {
        customerApi
          .verifyQr(res.data.tagCode)
          .then((vRes) => {
            if (vRes?.success) setCanClaimTag(true);
          })
          .catch(() => setCanClaimTag(false));
      }
    } catch (err) {
      setError(err.message || 'Unable to load QR sticker details');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (resolvedCode) {
      loadTagInfo(resolvedCode);
    }
  }, [resolvedCode, loadTagInfo]);

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    const clean = extractQrTagCode(manualCode);
    if (!clean) return;
    navigate(`/scan/${encodeURIComponent(clean)}`);
  };

  const handleTriggerCall = async (e) => {
    e.preventDefault();
    if (!resolvedCode || !selectedKey) return;
    setError('');
    setSubmitting(true);
    try {
      const selectedOption = tagInfo?.options?.find((o) => o.key === selectedKey);
      const res = await adminApi.publicScan.notifyOwner(resolvedCode, {
        reasonKey: selectedKey,
        reason: selectedOption?.title || selectedKey,
        location: locationText,
        note: noteText
      });
      setCallResult(res.data);
      if (res.data?.callUrl) {
        window.location.href = res.data.callUrl;
      }
    } catch (err) {
      setError(err.message || 'Failed to initiate call to owner');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0c0f17] flex flex-col justify-between p-4 sm:p-6 transition-colors">
      <div className="max-w-xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-grotesk font-black flex items-center justify-center shadow-sm shadow-blue-500/20">
            <QrCode className="w-4 h-4" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-grotesk font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
              Ride<b className="text-blue-600 font-extrabold">Tag</b>
            </span>
            <span className="text-[11px] font-grotesk font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
              Vehicle Alert
            </span>
          </div>
        </div>

        <button
          onClick={onToggleTheme}
          className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#22293e] hover:border-blue-500 bg-white dark:bg-[#141824] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-600" />
          )}
        </button>
      </div>

      <div className="w-full max-w-xl mx-auto my-6 space-y-4">
        {!resolvedCode && (
          <div className="admin-card p-6 space-y-4 shadow-xl">
            <div className="text-center space-y-1">
              <h1 className="text-xl font-extrabold font-grotesk text-slate-900 dark:text-white">
                Scan or Enter Vehicle QR Tag
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scan the RideTag QR sticker using your camera, upload a QR photo, or enter the tag code (e.g. RT-10001).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={cameraActive ? stopCamera : startCamera}
                className="admin-btn-primary py-2.5 text-xs font-bold font-grotesk flex items-center justify-center gap-2"
              >
                {cameraActive ? <X className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
                <span>{cameraActive ? 'Stop Camera' : 'Scan with Camera'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="admin-btn-secondary py-2.5 text-xs font-bold font-grotesk flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Upload QR Image</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageScan}
                className="hidden"
              />
            </div>

            {cameraActive && (
              <div className="relative rounded-2xl overflow-hidden border-2 border-blue-500 bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-72 object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-44 h-44 border-2 border-amber-400/90 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                </div>
                <div className="absolute bottom-2.5 left-2.5 right-2.5 text-center text-[11px] font-semibold text-white bg-black/70 rounded-lg py-1.5 px-2">
                  Point your camera at the RideTag QR sticker
                </div>
              </div>
            )}

            {cameraError && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-medium">
                {cameraError}
              </div>
            )}

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200 dark:border-[#1e2436]" />
              <span className="shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Or Enter Tag Code
              </span>
              <div className="flex-grow border-t border-slate-200 dark:border-[#1e2436]" />
            </div>

            <form onSubmit={handleLookupSubmit} className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="RT-10001"
                className="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono uppercase"
                required
              />
              <button type="submit" className="admin-btn-primary px-5 text-xs font-bold font-grotesk">
                Open Tag
              </button>
            </form>
          </div>
        )}

        {resolvedCode && loading && (
          <div className="admin-card p-8 text-center text-xs font-grotesk font-bold text-slate-500">
            Loading RideTag QR sticker {resolvedCode}...
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            {error}
          </div>
        )}

        {!loading && tagInfo && !tagInfo.isActive && (
          <div className="admin-card p-6 sm:p-8 text-center space-y-3 shadow-xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
              {tagInfo.tagCode}
            </div>
            <h2 className="text-lg font-extrabold font-grotesk text-slate-900 dark:text-white">
              {tagInfo.isBlocked ? 'QR Sticker Blocked' : 'QR Sticker Not Activated Yet'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {tagInfo.message}
            </p>
            {canClaimTag && (
              <div className="pt-2">
                <Link
                  to={`/customer/register?tag=${encodeURIComponent(tagInfo.tagCode)}`}
                  className="admin-btn-primary text-xs py-2.5 px-5 font-bold font-grotesk inline-flex items-center gap-2"
                >
                  <span>Activate / Link This QR Sticker</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>
        )}

        {!loading && tagInfo && tagInfo.isActive && (
          <div className="admin-card p-5 sm:p-6 space-y-5 shadow-xl">
            {/* Vehicle Header Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 text-white flex items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-full font-grotesk">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{tagInfo.tagCode}</span>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono tracking-wider mt-1.5">
                  {tagInfo.vehicleNumber}
                </div>
                <div className="text-xs text-blue-100 mt-0.5">
                  {tagInfo.vehicleType}
                  {tagInfo.vehicleModel ? ` • ${tagInfo.vehicleModel}` : ''} • Owner: {tagInfo.ownerName}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <Car className="w-6 h-6 text-white" />
              </div>
            </div>

            {callResult ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm font-grotesk">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>Alert Logged & Call Ready</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Reason: <strong>{callResult.reason}</strong> • Owner Phone:{' '}
                    <span className="font-mono font-bold">{callResult.maskedOwnerPhone}</span>
                  </p>
                  <div className="text-[11px] font-mono text-slate-400">
                    Ref: {callResult.callCode} • {callResult.scanCode}
                  </div>
                </div>

                <a
                  href={callResult.callUrl}
                  className="w-full admin-btn-primary py-3.5 text-sm font-bold font-grotesk flex items-center justify-center gap-2"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>Call Vehicle Owner ({callResult.maskedOwnerPhone})</span>
                </a>

                {Array.isArray(callResult.emergencyContacts) && callResult.emergencyContacts.length > 0 ? (
                  <div className="space-y-2">
                    {callResult.emergencyContacts.map((ec, idx) => (
                      <a
                        key={`${ec.maskedPhone}-${idx}`}
                        href={ec.callUrl}
                        className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold font-grotesk flex items-center justify-center gap-2 transition"
                      >
                        <AlertTriangle className="w-4 h-4" />
                        <span>
                          Call Emergency {idx + 1}: {ec.name} ({ec.maskedPhone})
                        </span>
                      </a>
                    ))}
                  </div>
                ) : (
                  callResult.emergencyCallUrl && (
                    <a
                      href={callResult.emergencyCallUrl}
                      className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold font-grotesk flex items-center justify-center gap-2 transition"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      <span>
                        Call Emergency Contact: {callResult.emergencyContactName} ({callResult.emergencyMaskedPhone})
                      </span>
                    </a>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setCallResult(null)}
                  className="w-full admin-btn-secondary py-2.5 text-xs font-bold font-grotesk"
                >
                  Select Another Reason
                </button>
              </div>
            ) : (
              <form onSubmit={handleTriggerCall} className="space-y-4">
                <div>
                  <h2 className="text-sm font-extrabold font-grotesk text-slate-900 dark:text-white">
                    Select Reason to Contact Owner
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Choose an issue below to alert and call the vehicle owner immediately.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {(tagInfo.options || []).map((opt) => {
                    const IconComp = OPTION_ICONS[opt.key] || AlertTriangle;
                    const isSelected = selectedKey === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setSelectedKey(opt.key)}
                        className={`w-full text-left p-3.5 rounded-xl border transition flex items-start gap-3 ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-2 ring-blue-500/20'
                            : 'border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] hover:border-blue-400'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                            OPTION_STYLES[opt.priority] || OPTION_STYLES.normal
                          }`}
                        >
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold font-grotesk text-sm text-slate-900 dark:text-white">
                            {opt.label}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {opt.description}
                          </div>
                        </div>
                        <div
                          className={`w-4 h-4 rounded-full border-2 mt-1 shrink-0 ${
                            isSelected
                              ? 'border-blue-600 bg-blue-600'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold font-grotesk uppercase tracking-wider text-slate-500 mb-1">
                      Location (Optional)
                    </label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        value={locationText}
                        onChange={(e) => setLocationText(e.target.value)}
                        placeholder="e.g. Gate 2 Parking"
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold font-grotesk uppercase tracking-wider text-slate-500 mb-1">
                      Short Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Any helpful detail..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !selectedKey}
                  className="w-full admin-btn-primary py-3.5 text-sm font-bold font-grotesk flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>{submitting ? 'Connecting Call...' : 'Call Owner Now'}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <div className="text-center text-[11px] text-slate-400 dark:text-slate-500">
        RideTag Smart Vehicle Protection • Privacy-Protected Owner Calling
      </div>
    </div>
  );
}
