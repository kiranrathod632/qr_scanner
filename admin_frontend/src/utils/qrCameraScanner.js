import jsQR from 'jsqr';

/**
 * Extracts a RideTag code (e.g. RT-10001) from a scanned URL or plain tag string.
 */
export function extractQrTagCode(raw = '') {
  const input = String(raw || '').trim();
  if (!input) return '';

  const pathMatch = input.match(/\/scan\/([^/?#]+)/i);
  if (pathMatch && pathMatch[1]) {
    return decodeURIComponent(pathMatch[1]).trim();
  }

  try {
    if (/^https?:\/\//i.test(input)) {
      const parsed = new URL(input);
      const paramCode = parsed.searchParams.get('tag') || parsed.searchParams.get('code');
      if (paramCode) return paramCode.trim();
    }
  } catch {
    // Ignore malformed URLs and fall back to raw input
  }

  return input;
}

/**
 * Opens camera stream with environment camera preference and webcam fallback.
 */
export async function openCameraStream() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Camera is not available in this browser or context (HTTPS/localhost required).');
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
  } catch (err) {
    if (err?.name === 'OverconstrainedError' || err?.name === 'NotFoundError') {
      return await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
    }
    throw err;
  }
}

/**
 * Creates a cross-browser QR frame detector using BarcodeDetector (when available)
 * and jsQR canvas decoding as universal fallback (Windows Chrome, Firefox, Safari, iOS).
 */
export function createVideoQrDetector() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let nativeDetector = null;

  if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
    try {
      nativeDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
    } catch {
      nativeDetector = null;
    }
  }

  return async function detect(video) {
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      return null;
    }

    if (nativeDetector) {
      try {
        const barcodes = await nativeDetector.detect(video);
        if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
          return barcodes[0].rawValue;
        }
      } catch {
        // Fall back to jsQR if native detector fails on this platform
        nativeDetector = null;
      }
    }

    if (!ctx) return null;
    const maxDim = 720;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.max(1, Math.floor(video.videoWidth * scale));
    const h = Math.max(1, Math.floor(video.videoHeight * scale));

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.drawImage(video, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    const result = jsQR(imageData.data, w, h, {
      inversionAttempts: 'attemptBoth',
    });

    return result?.data || null;
  };
}

/**
 * Decodes a QR code from an uploaded image file (PNG/JPG/WebP).
 */
export async function decodeQrFromImageFile(file) {
  if (!file) return null;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read selected image file'));
      image.src = objectUrl;
    });

    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.floor(img.width * scale));
    const h = Math.max(1, Math.floor(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);
    const result = jsQR(imageData.data, w, h, {
      inversionAttempts: 'attemptBoth',
    });

    return result?.data || null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
