import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, QrCode, CheckCircle2, XCircle, List, X } from 'lucide-react';
import { adminApi } from '../services/api';

/**
 * Scan-First QR selector with Camera BarcodeDetector, manual QR code/URL verification,
 * and dropdown list fallback.
 */
export default function QrScannerInput({
  availableTags = [],
  selectedTag,
  onSelectTag,
  optionalLabel = false
}) {
  const [mode, setMode] = useState('scan'); // 'scan' | 'list'
  const [scanInput, setScanInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [scanError, setScanError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNote, setCameraNote] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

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

  const verifyAndSelectCode = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim();
      if (!code) {
        setScanError('Please scan or enter a QR code (e.g. RT-10001)');
        return;
      }
      setVerifying(true);
      setScanError('');
      try {
        const res = await adminApi.users.verifyCustomerQr(code);
        if (res?.data) {
          onSelectTag(res.data);
          setScanInput(res.data.tagCode);
          stopCamera();
        }
      } catch (err) {
        setScanError(err.message || 'QR verification failed');
      } finally {
        setVerifying(false);
      }
    },
    [onSelectTag, stopCamera]
  );

  const startCamera = async () => {
    setScanError('');
    setCameraNote('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraNote('Camera is not available on this browser. Enter QR code manually or select from list.');
      return;
    }

    if (!('BarcodeDetector' in window)) {
      setCameraNote('Live camera QR decoding is not supported in this browser. Paste/type QR code or select from list.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setCameraActive(true);

      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });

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
              setScanInput(rawVal);
              await verifyAndSelectCode(rawVal);
              return;
            }
          } catch {
            // Continue scanning next frame
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    } catch (err) {
      stopCamera();
      setCameraNote(err.message || 'Could not access camera. Check browser permissions or use manual/list mode.');
    }
  };

  const handleListChange = (tagId) => {
    setScanError('');
    if (!tagId) {
      onSelectTag(null);
      return;
    }
    const found = availableTags.find((t) => t._id === tagId) || null;
    onSelectTag(found);
  };

  return (
    <div className="space-y-3 p-3.5 rounded-xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-[11px] font-bold font-grotesk uppercase tracking-wider text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
          <QrCode className="w-3.5 h-3.5" />
          <span>
            Step 1: Scan or Select QR Sticker{optionalLabel ? ' (Optional)' : ''}
          </span>
        </div>

        <div className="inline-flex rounded-lg p-0.5 bg-white dark:bg-[#151926] border border-slate-200 dark:border-[#22293e] text-[11px] font-bold font-grotesk">
          <button
            type="button"
            onClick={() => setMode('scan')}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition ${
              mode === 'scan'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Camera className="w-3 h-3" />
            <span>Scan QR</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setMode('list');
            }}
            className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 transition ${
              mode === 'list'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <List className="w-3 h-3" />
            <span>Select from List</span>
          </button>
        </div>
      </div>

      {selectedTag ? (
        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-mono">{selectedTag.tagCode}</span>
            <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/80 dark:bg-[#151926] border border-emerald-200 dark:border-emerald-800">
              {selectedTag.isPaid ? 'PAID' : selectedTag.paymentStatus || 'UNPAID'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectTag(null);
              setScanInput('');
              setScanError('');
            }}
            className="text-slate-500 hover:text-rose-600 p-1 rounded-lg"
            title="Change QR Tag"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : mode === 'scan' ? (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={scanInput}
              onChange={(e) => setScanInput(e.target.value)}
              placeholder="Scan or enter QR code (e.g. RT-10001)"
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => verifyAndSelectCode(scanInput)}
                disabled={verifying || !scanInput.trim()}
                className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold font-grotesk transition"
              >
                {verifying ? 'Verifying...' : 'Verify QR'}
              </button>
              <button
                type="button"
                onClick={cameraActive ? stopCamera : startCamera}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-700 dark:text-slate-200 text-xs font-bold font-grotesk inline-flex items-center gap-1.5 hover:border-blue-500 transition"
              >
                <Camera className="w-3.5 h-3.5 text-blue-600" />
                <span>{cameraActive ? 'Stop Camera' : 'Open Camera'}</span>
              </button>
            </div>
          </div>

          {cameraActive && (
            <div className="relative rounded-xl overflow-hidden border border-blue-300 dark:border-blue-800 bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full max-h-52 object-cover"
              />
              <div className="absolute bottom-2 left-2 right-2 text-center text-[11px] font-semibold text-white bg-black/60 rounded-lg py-1 px-2">
                Point camera at the RideTag QR sticker
              </div>
            </div>
          )}

          {cameraNote && (
            <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
              {cameraNote}
            </p>
          )}
        </div>
      ) : (
        <div>
          <select
            value={selectedTag?._id || ''}
            onChange={(e) => handleListChange(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono"
          >
            <option value="">
              {optionalLabel
                ? '-- Select QR tag from your stock (optional) --'
                : '-- Select QR tag from your stock --'}
            </option>
            {availableTags.map((t) => (
              <option key={t._id} value={t._id}>
                {t.tagCode} ({t.isPaid ? 'PAID' : t.paymentStatus || 'UNPAID'}) - {t.status}
              </option>
            ))}
          </select>
        </div>
      )}

      {scanError && (
        <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-semibold flex items-center gap-1.5">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{scanError}</span>
        </div>
      )}
    </div>
  );
}
