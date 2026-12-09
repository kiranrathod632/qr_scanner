import QRCode from 'qrcode';
import { getCustomerWebsiteUrl } from '../services/apiConfig';

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;

// 150 DPI A4 canvas for crisp QR codes and fast client-side PDF generation
const CANVAS_WIDTH = 1240;
const CANVAS_HEIGHT = 1754;

const LAYOUT_GRIDS = {
  6: { cols: 2, rows: 3 },
  12: { cols: 2, rows: 6 },
  24: { cols: 3, rows: 8 },
};

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawEmergencySticker(ctx, { x, y, w, h, qrCanvas, tagCode }) {
  const outerR = Math.max(8, w * 0.028);

  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, outerR);
  ctx.clip();

  // Clean pure white card surface
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);

  // 1. Top Full-Width Midnight Navy Header Bar
  const topH = Math.max(22, h * 0.17);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x, y, w, topH);

  const padX = Math.max(11, w * 0.038);

  // "RideTag" wordmark
  const brandFont = Math.max(11.5, Math.round(topH * 0.54));
  ctx.font = `800 ${brandFont}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const brandX = x + padX;
  const rideW = ctx.measureText('Ride').width;
  const tagW = ctx.measureText('Tag').width;

  ctx.fillStyle = '#ffffff';
  ctx.fillText('Ride', brandX, y + topH / 2);
  ctx.fillStyle = '#60a5fa';
  ctx.fillText('Tag', brandX + rideW, y + topH / 2);

  // Subtle VAHAN RAKSHAK subtitle on wider stickers
  if (w >= 340) {
    const subX = brandX + rideW + tagW + 10;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(subX - 5, y + topH * 0.28);
    ctx.lineTo(subX - 5, y + topH * 0.72);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 ${Math.max(7.5, Math.round(topH * 0.28))}px sans-serif`;
    ctx.fillText('VAHAN RAKSHAK', subX, y + topH / 2);
  }

  // Right Vivid Crimson Pill with White Dot: "● SOS • ALERT"
  const sosFont = Math.max(8, Math.round(topH * 0.35));
  ctx.font = `900 ${sosFont}px sans-serif`;
  const sosLabel = 'SOS • ALERT';
  const sosTextW = ctx.measureText(sosLabel).width;
  const dotR = Math.max(2.5, topH * 0.11);
  const sosPillW = sosTextW + dotR * 2 + Math.max(16, w * 0.045);
  const sosPillH = Math.max(14, topH * 0.6);
  const sosPillX = x + w - padX - sosPillW;
  const sosPillY = y + (topH - sosPillH) / 2;

  drawRoundedRect(ctx, sosPillX, sosPillY, sosPillW, sosPillH, sosPillH / 2);
  ctx.fillStyle = '#dc2626';
  ctx.fill();

  const dotX = sosPillX + Math.max(8, w * 0.02);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(dotX, y + topH / 2, dotR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(sosLabel, dotX + dotR + 5, y + topH / 2);

  // 2. Bottom Royal Blue Accent Strip
  const botH = Math.max(15, h * 0.11);
  const botY = y + h - botH;
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(x, botY, w, botH);

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.max(7.5, Math.round(botH * 0.52))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SCAN WITH ANY CAMERA • NO APP NEEDED', x + w / 2, botY + botH / 2);

  // 3. Middle Body Area
  const bodyTop = y + topH;
  const bodyH = botY - bodyTop;
  const bodyPadY = Math.max(3, bodyH * 0.035);
  const colGap = Math.max(8, w * 0.025);

  // Right Column: Oversized QR Frame + Compact Lower Tag Code Pill
  const rightAreaH = bodyH - bodyPadY * 2;
  const codePillH = Math.max(11, rightAreaH * 0.12);
  const codeGap = Math.max(2, rightAreaH * 0.02);
  const qrBoxSize = Math.min(w * 0.48, rightAreaH - codePillH - codeGap);
  const rightX = x + w - padX - qrBoxSize;
  const qrBoxY = bodyTop + (bodyH - (qrBoxSize + codeGap + codePillH)) / 2;

  drawRoundedRect(ctx, rightX, qrBoxY, qrBoxSize, qrBoxSize, Math.max(5, qrBoxSize * 0.05));
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.drawImage(qrCanvas, rightX, qrBoxY, qrBoxSize, qrBoxSize);

  // Compact Horizontal Tag Code Pill below QR
  const codePillY = qrBoxY + qrBoxSize + codeGap;
  drawRoundedRect(ctx, rightX, codePillY, qrBoxSize, codePillH, Math.max(3, codePillH * 0.24));
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(8.5, Math.round(codePillH * 0.68))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagCode || '', rightX + qrBoxSize / 2, codePillY + codePillH / 2);

  // Left Column: High-Contrast Bold Typography for Car & Bike Visibility
  const leftX = x + padX;
  const leftW = rightX - colGap - leftX;
  const leftTop = bodyTop + bodyPadY;
  const leftH = bodyH - bodyPadY * 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const kickerFont = Math.max(7.5, Math.round(leftH * 0.085));
  ctx.fillStyle = '#1d4ed8';
  ctx.font = `800 ${kickerFont}px sans-serif`;
  ctx.fillText('SMART VEHICLE TAG', leftX, leftTop + leftH * 0.08);

  const headFont = Math.max(13, Math.round(leftH * 0.22));
  ctx.font = `900 ${headFont}px sans-serif`;
  ctx.fillStyle = '#000000';
  ctx.fillText('SCAN TO ALERT', leftX, leftTop + leftH * 0.26);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillText('VEHICLE OWNER', leftX, leftTop + leftH * 0.45);

  // High-Contrast Blue-Tinted Privacy Pill anchored at bottom
  const privFont = Math.max(7.5, Math.round(leftH * 0.085));
  const privH = Math.max(15, leftH * 0.18);
  const privY = leftTop + leftH - privH;
  const privLabel = 'Number 100% Private';
  ctx.font = `800 ${privFont}px sans-serif`;
  const privW = Math.min(leftW, ctx.measureText(privLabel).width + Math.max(16, leftW * 0.12));

  drawRoundedRect(ctx, leftX, privY, privW, privH, 5);
  ctx.fillStyle = '#eff6ff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(29, 78, 216, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.fillText(privLabel, leftX + privW / 2, privY + privH / 2);

  ctx.restore();

  // Thick High-Visibility Royal Blue Outer Border
  drawRoundedRect(ctx, x, y, w, h, outerR);
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = Math.max(2.75, w * 0.007);
  ctx.stroke();
}

async function renderStickerPageCanvas({ batch, pageTags, perSheet, pageIndex, totalPages }) {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');

  // Solid white background (required for JPEG)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const marginX = 34;
  const headerTop = 36;
  const headerBottom = 86;
  const marginBottom = 34;

  // Page header
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`RideTag QR Batch: ${batch.id || ''}`, marginX, headerTop + 10);

  ctx.fillStyle = '#475569';
  ctx.font = '600 17px sans-serif';
  const subTitle = [batch.title, batch.tagRange].filter(Boolean).join(' • ');
  ctx.fillText(subTitle, marginX, headerTop + 36);

  ctx.fillStyle = '#2563eb';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Page ${pageIndex + 1} of ${totalPages}`, CANVAS_WIDTH - marginX, headerTop + 22);

  // Header divider
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, headerBottom);
  ctx.lineTo(CANVAS_WIDTH - marginX, headerBottom);
  ctx.stroke();

  const grid = LAYOUT_GRIDS[perSheet] || LAYOUT_GRIDS[12];
  const gapX = perSheet === 6 ? 24 : perSheet === 12 ? 20 : 14;
  const gapY = perSheet === 6 ? 24 : perSheet === 12 ? 18 : 14;

  const gridTop = headerBottom + 20;
  const availW = CANVAS_WIDTH - marginX * 2;
  const availH = CANVAS_HEIGHT - gridTop - marginBottom;

  const cellW = (availW - gapX * (grid.cols - 1)) / grid.cols;
  const cellH = (availH - gapY * (grid.rows - 1)) / grid.rows;
  const stickerH = Math.min(cellH, cellW * 0.56);

  // Pre-render QR canvases for this page
  const qrPx = Math.max(180, Math.floor(stickerH * 0.92));
  const qrCanvases = await Promise.all(
    pageTags.map(async (tag) => {
      const qrCanvas = document.createElement('canvas');
      const qrContent = tag.qrUrl || `${getCustomerWebsiteUrl()}/scan/${tag.tagCode}`;
      await QRCode.toCanvas(qrCanvas, qrContent, {
        width: qrPx,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
      });
      return qrCanvas;
    })
  );

  pageTags.forEach((tag, idx) => {
    const col = idx % grid.cols;
    const row = Math.floor(idx / grid.cols);
    const cellX = marginX + col * (cellW + gapX);
    const cellY = gridTop + row * (cellH + gapY);
    const stickerY = cellY + (cellH - stickerH) / 2;

    drawEmergencySticker(ctx, {
      x: cellX,
      y: stickerY,
      w: cellW,
      h: stickerH,
      qrCanvas: qrCanvases[idx],
      tagCode: tag.tagCode,
    });
  });

  return canvas;
}

function buildPdfFromJpegPages(pages) {
  const encoder = new TextEncoder();
  const chunks = [];
  let currentOffset = 0;

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    currentOffset += bytes.length;
  };

  const pushText = (text) => {
    pushBytes(encoder.encode(text));
  };

  // PDF header with binary marker
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const totalObjects = 2 + pages.length * 3;
  const offsets = new Array(totalObjects + 1).fill(0);

  // 1: Catalog
  offsets[1] = currentOffset;
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  const kidsRefs = pages.map((_, idx) => `${3 + idx * 3} 0 R`).join(' ');
  offsets[2] = currentOffset;
  pushText(`2 0 obj\n<< /Type /Pages /Kids [${kidsRefs}] /Count ${pages.length} >>\nendobj\n`);

  pages.forEach((page, idx) => {
    const pageObjId = 3 + idx * 3;
    const contentObjId = pageObjId + 1;
    const imgObjId = pageObjId + 2;
    const imgName = `Im${idx}`;

    // Page object
    offsets[pageObjId] = currentOffset;
    pushText(
      `${pageObjId} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_WIDTH_PT} ${A4_HEIGHT_PT}] ` +
        `/Resources << /XObject << /${imgName} ${imgObjId} 0 R >> >> ` +
        `/Contents ${contentObjId} 0 R >>\n` +
        `endobj\n`
    );

    // Content stream object
    const contentStr = `q\n${A4_WIDTH_PT} 0 0 ${A4_HEIGHT_PT} 0 0 cm\n/${imgName} Do\nQ\n`;
    const contentBytes = encoder.encode(contentStr);
    offsets[contentObjId] = currentOffset;
    pushText(`${contentObjId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushText('endstream\nendobj\n');

    // Image XObject (DCTDecode JPEG)
    offsets[imgObjId] = currentOffset;
    pushText(
      `${imgObjId} 0 obj\n` +
        `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\n` +
        `stream\n`
    );
    pushBytes(page.jpegBytes);
    pushText('\nendstream\nendobj\n');
  });

  // Cross-reference table
  const xrefOffset = currentOffset;
  pushText(`xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= totalObjects; i++) {
    pushText(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushText(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  return new Blob(chunks, { type: 'application/pdf' });
}

/**
 * Generates and downloads a multi-page A4 PDF containing rendered QR stickers for a batch.
 */
export async function downloadBatchQrPdf({ batch, tags, perSheet = 12 }) {
  if (!batch || !Array.isArray(tags) || tags.length === 0) {
    throw new Error('No QR tags available to download for this batch.');
  }

  const sheetCount = [6, 12, 24].includes(Number(perSheet)) ? Number(perSheet) : 12;
  const totalPages = Math.ceil(tags.length / sheetCount);
  const pages = [];

  for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
    const start = pageIndex * sheetCount;
    const pageTags = tags.slice(start, start + sheetCount);
    const canvas = await renderStickerPageCanvas({
      batch,
      pageTags,
      perSheet: sheetCount,
      pageIndex,
      totalPages,
    });
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const base64 = dataUrl.split(',')[1];
    pages.push({
      width: canvas.width,
      height: canvas.height,
      jpegBytes: base64ToUint8Array(base64),
    });
  }

  const pdfBlob = buildPdfFromJpegPages(pages);
  const url = window.URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${batch.id || 'QR_Batch'}_QR_Stickers.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
