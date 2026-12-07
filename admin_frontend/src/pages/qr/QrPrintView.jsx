import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { Printer, Download, QrCode } from 'lucide-react';
import { adminApi } from '../../services/api';

export default function QrPrintView() {
  const [searchParams] = useSearchParams();
  const initialBatch = searchParams.get('batch') || '';

  const [batches, setBatches] = useState([]);
  const [selectedBatchId, setSelectedBatchId] = useState(initialBatch);
  const [sheetLayout, setSheetLayout] = useState('12');
  const [paperFormat, setPaperFormat] = useState('a4');
  const [tags, setTags] = useState([]);
  const [qrImages, setQrImages] = useState({});

  useEffect(() => {
    adminApi.qr
      .getBatches()
      .then((res) => {
        const list = res.data?.batches || [];
        setBatches(list);
        if (!selectedBatchId && list.length > 0) {
          setSelectedBatchId(list[0].id);
        }
      })
      .catch((err) => console.error('Failed to load batches:', err));
  }, [selectedBatchId]);

  useEffect(() => {
    if (!selectedBatchId) return;
    adminApi.qr
      .getBatchTags(selectedBatchId, Number(sheetLayout))
      .then(async (res) => {
        const tagList = res.data?.tags || [];
        setTags(tagList);
        const imgs = {};
        for (const t of tagList) {
          imgs[t.tagCode] = await QRCode.toDataURL(t.qrUrl || `https://ridetag.in/scan/${t.tagCode}`, {
            width: 140,
            margin: 1
          });
        }
        setQrImages(imgs);
      })
      .catch((err) => console.error('Failed to load batch tags:', err));
  }, [selectedBatchId, sheetLayout]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>QR Operations</span>
            <span>/</span>
            <span>Print & Export</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            Print & Sticker Export Studio
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Export print-ready PDF layouts and die-cut vector sheets for commercial vinyl printers.
          </p>
        </div>

        <button onClick={() => window.print()} className="admin-btn-primary self-start sm:self-center">
          <Printer className="w-4 h-4" />
          <span>Print Sticker Sheet</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 admin-card p-5 space-y-4">
          <div className="border-b border-slate-200 dark:border-[#1e2436] pb-3">
            <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
              Sheet Parameters
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure stickers per sheet and media size
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Select Batch to Print
            </label>
            <select
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            >
              {batches.length === 0 ? (
                <option value="">No batches available</option>
              ) : (
                batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id} ({b.tagRange}) • {b.quantity} QRs
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Layout Template (Stickers per Sheet)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {['6', '12', '24'].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setSheetLayout(count)}
                  className={`py-2 rounded-xl text-xs font-bold font-grotesk border transition ${
                    sheetLayout === count
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/20'
                      : 'border-slate-200 dark:border-[#22293e] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {count} per A4
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Print Media
            </label>
            <select
              value={paperFormat}
              onChange={(e) => setPaperFormat(e.target.value)}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            >
              <option value="a4">A4 Sheet (Standard 300 DPI Vinyl)</option>
              <option value="roll">Continuous Roll (Industrial Die-Cut)</option>
            </select>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              onClick={() => selectedBatchId && adminApi.qr.exportBatchCsv(selectedBatchId)}
              disabled={!selectedBatchId}
              className="w-full admin-btn-primary py-2.5 text-xs font-bold font-grotesk"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Batch Tags CSV</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-8 admin-card p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1e2436] pb-3">
            <div>
              <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                A4 Vinyl Sheet Preview ({sheetLayout} Stickers per Sheet)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Die-cut alignment ready for plotter / laser cutting
              </p>
            </div>
            <span className="text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900/40">
              Scale: 1:1 Print Ready
            </span>
          </div>

          <div className="p-2.5 sm:p-4 bg-slate-100 dark:bg-[#0c0f17] rounded-xl border border-slate-200 dark:border-[#1e2436]">
            <div className={`grid ${sheetLayout === '6' ? 'grid-cols-1 sm:grid-cols-2 gap-4' : 'grid-cols-2 sm:grid-cols-3 gap-2.5'} bg-white p-3 sm:p-6 rounded-lg shadow-inner min-h-[420px]`}>
              {tags.length === 0 ? (
                <div className="col-span-full flex items-center justify-center text-xs text-slate-400">
                  Generate a QR batch first to preview printable stickers.
                </div>
              ) : (
                tags.slice(0, Number(sheetLayout)).map((t) => (
                  <div
                    key={t.tagCode}
                    className="border-2 border-blue-600 rounded-xl p-2.5 bg-white text-slate-900 flex flex-col items-center justify-center text-center shadow-xs"
                  >
                    <div className="text-[9px] font-black font-grotesk text-slate-900 tracking-tight">
                      Ride<b className="text-blue-600">Tag</b>
                    </div>
                    <div className="w-16 h-16 bg-slate-100 rounded flex items-center justify-center my-1 border border-slate-200 overflow-hidden">
                      {qrImages[t.tagCode] ? (
                        <img src={qrImages[t.tagCode]} alt={t.tagCode} className="w-14 h-14 object-contain" />
                      ) : (
                        <QrCode className="w-12 h-12 text-slate-800" />
                      )}
                    </div>
                    <div className="font-mono font-bold text-[10px] text-slate-900">
                      {t.tagCode}
                    </div>
                    <div className="text-[7px] text-slate-500 uppercase tracking-tight">
                      Scan to Call Owner
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
