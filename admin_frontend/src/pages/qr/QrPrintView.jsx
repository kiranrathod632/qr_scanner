import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Printer,
  Download,
  Search,
  Eye,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { getCustomerWebsiteUrl } from '../../services/apiConfig';
import { downloadBatchQrPdf } from '../../utils/qrPdfExport';
import EmergencyStickerCard from '../../components/EmergencyStickerCard';

function chunkArray(items, size) {
  const result = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

export default function QrPrintView() {
  const [searchParams] = useSearchParams();
  const initialBatch = searchParams.get('batch') || '';

  const [batches, setBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(true);
  const [selectedBatchId, setSelectedBatchId] = useState(initialBatch);
  const [sheetLayout, setSheetLayout] = useState('12');
  const [paperFormat, setPaperFormat] = useState('a4');
  const [tags, setTags] = useState([]);
  const [tagsLoading, setTagsLoading] = useState(false);
  const [qrImages, setQrImages] = useState({});
  const [qrImagesReady, setQrImagesReady] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [previewPage, setPreviewPage] = useState(1);
  const [downloadingPdfBatchId, setDownloadingPdfBatchId] = useState('');
  const [pendingPrintBatchId, setPendingPrintBatchId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setBatchesLoading(true);
    adminApi.qr
      .getBatches()
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.batches || [];
        setBatches(list);
        setSelectedBatchId((prev) => prev || (list.length > 0 ? list[0].id : ''));
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load batches:', err);
          setError(err.message || 'Failed to load QR batches');
        }
      })
      .finally(() => {
        if (!cancelled) setBatchesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedBatch = useMemo(
    () => batches.find((b) => b.id === selectedBatchId) || null,
    [batches, selectedBatchId]
  );

  useEffect(() => {
    if (!selectedBatchId) {
      setTags([]);
      setQrImages({});
      setQrImagesReady(false);
      return;
    }

    let cancelled = false;
    setTagsLoading(true);
    setQrImagesReady(false);
    setPreviewPage(1);
    setError('');

    const fetchLimit = Math.max(Number(selectedBatch?.quantity || 0), 5000);

    adminApi.qr
      .getBatchTags(selectedBatchId, fetchLimit)
      .then(async (res) => {
        if (cancelled) return;
        const tagList = res.data?.tags || [];
        setTags(tagList);
        setQrImages({});

        // Generate QR images in chunks so first page renders immediately
        const chunkSize = 24;
        for (let i = 0; i < tagList.length; i += chunkSize) {
          if (cancelled) return;
          const slice = tagList.slice(i, i + chunkSize);
          const entries = await Promise.all(
            slice.map(async (t) => {
              const url = await QRCode.toDataURL(
                t.qrUrl || `${getCustomerWebsiteUrl()}/scan/${t.tagCode}`,
                { width: 160, margin: 1 }
              );
              return [t.tagCode, url];
            })
          );
          if (cancelled) return;
          setQrImages((prev) => {
            const next = { ...prev };
            for (const [code, dataUrl] of entries) {
              next[code] = dataUrl;
            }
            return next;
          });
        }

        if (!cancelled) {
          setQrImagesReady(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Failed to load batch tags:', err);
          setError(err.message || 'Failed to load batch QR codes');
        }
      })
      .finally(() => {
        if (!cancelled) setTagsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBatchId, selectedBatch?.quantity]);

  // Trigger print once requested batch's QR images are fully rendered
  useEffect(() => {
    if (!pendingPrintBatchId) return;
    if (pendingPrintBatchId === selectedBatchId && qrImagesReady && !tagsLoading) {
      const timer = setTimeout(() => {
        setPendingPrintBatchId('');
        window.print();
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [pendingPrintBatchId, selectedBatchId, qrImagesReady, tagsLoading]);

  const filteredBatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter(
      (b) =>
        (b.id || '').toLowerCase().includes(q) ||
        (b.title || '').toLowerCase().includes(q) ||
        (b.tagRange || '').toLowerCase().includes(q) ||
        (b.status || '').toLowerCase().includes(q)
    );
  }, [batches, searchTerm]);

  const perSheet = Number(sheetLayout);
  const totalPages = Math.max(1, Math.ceil(tags.length / perSheet));
  const safePage = Math.min(previewPage, totalPages);
  const pageStartIdx = (safePage - 1) * perSheet;
  const currentPageTags = tags.slice(pageStartIdx, pageStartIdx + perSheet);
  const allPrintPages = useMemo(() => chunkArray(tags, perSheet), [tags, perSheet]);

  const handleLayoutChange = (count) => {
    setSheetLayout(count);
    setPreviewPage(1);
  };

  const handleDownloadBatchQrPdf = async (batch) => {
    if (!batch) return;
    setError('');
    setDownloadingPdfBatchId(batch.id);
    try {
      let batchTags = [];
      if (batch.id === selectedBatchId && tags.length > 0) {
        batchTags = tags;
      } else {
        const res = await adminApi.qr.getBatchTags(
          batch.id,
          Math.max(Number(batch.quantity || 0), 5000)
        );
        batchTags = res.data?.tags || [];
      }
      await downloadBatchQrPdf({
        batch,
        tags: batchTags,
        perSheet,
      });
    } catch (err) {
      console.error('Failed to download QR PDF:', err);
      setError(err.message || 'Failed to generate QR PDF download');
    } finally {
      setDownloadingPdfBatchId('');
    }
  };

  const handlePrintBatch = (batchId) => {
    if (!batchId) return;
    if (batchId === selectedBatchId && qrImagesReady && !tagsLoading) {
      window.print();
      return;
    }
    setSelectedBatchId(batchId);
    setPendingPrintBatchId(batchId);
  };

  const previewGridClass =
    sheetLayout === '6'
      ? 'grid-cols-1 sm:grid-cols-2 gap-4 items-start content-start'
      : sheetLayout === '24'
      ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 items-start content-start'
      : 'grid-cols-1 sm:grid-cols-2 gap-3 items-start content-start';

  const printGridClass =
    sheetLayout === '6'
      ? 'grid-cols-2 gap-4 items-start content-start'
      : sheetLayout === '24'
      ? 'grid-cols-3 gap-2.5 items-start content-start'
      : 'grid-cols-2 gap-3 items-start content-start';

  const stickerSize = sheetLayout === '6' ? 'lg' : sheetLayout === '24' ? 'sm' : 'md';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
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

        <button
          type="button"
          onClick={() => selectedBatchId && handlePrintBatch(selectedBatchId)}
          disabled={!selectedBatchId || tags.length === 0}
          className="admin-btn-primary self-start sm:self-center"
        >
          <Printer className="w-4 h-4" />
          <span>
            {pendingPrintBatchId ? 'Preparing Print...' : 'Print Sticker Sheet'}
          </span>
        </button>
      </div>

      {error && (
        <div className="print:hidden p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Batch-Wise Generated QR List */}
      <div className="print:hidden admin-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1e2436] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                  Generated QR Batches (Batch-Wise)
                </h3>
                <span className="text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-900/40">
                  {filteredBatches.length} Batches
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any generated batch to preview stickers, download printable QR PDF sheets, or export CSV.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search batch ID, name, or tag range..."
              className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[320px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="sticky top-0 bg-white dark:bg-[#121622] z-10">
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Batch ID</th>
                <th className="py-3 px-3">Batch Name</th>
                <th className="py-3 px-3">Created Date</th>
                <th className="py-3 px-3">Tag Range</th>
                <th className="py-3 px-3 text-center">Quantity</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {batchesLoading ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Loading generated QR batches...
                  </td>
                </tr>
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No QR batches found. Generate a batch first to print or export.
                  </td>
                </tr>
              ) : (
                filteredBatches.map((batch) => {
                  const isSelected = batch.id === selectedBatchId;
                  const isDownloadingPdf = downloadingPdfBatchId === batch.id;
                  return (
                    <tr
                      key={batch.id}
                      onClick={() => setSelectedBatchId(batch.id)}
                      className={`cursor-pointer transition ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/25'
                          : 'hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50'
                      }`}
                    >
                      <td className="py-3 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300">
                        <div className="flex items-center gap-1.5">
                          <span>{batch.id}</span>
                          {isSelected && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 font-bold font-grotesk text-slate-900 dark:text-white">
                        {batch.title}
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                        {batch.createdDate}
                      </td>

                      <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {batch.tagRange}
                      </td>

                      <td className="py-3 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">
                        {batch.quantity} QRs
                      </td>

                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40">
                          {batch.status || 'Ready'}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedBatchId(batch.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold font-grotesk border transition ${
                              isSelected
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 dark:border-[#22293e] text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400'
                            }`}
                            title="Preview Batch QR Stickers"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isSelected ? 'Selected' : 'Preview'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDownloadBatchQrPdf(batch)}
                            disabled={isDownloadingPdf}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold font-grotesk bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition disabled:opacity-60"
                            title="Download PDF with all QR Stickers"
                          >
                            {isDownloadingPdf ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            <span>{isDownloadingPdf ? 'Generating...' : 'QR PDF'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => adminApi.qr.exportBatchCsv(batch.id)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                            title="Download Batch Tags CSV"
                          >
                            <FileSpreadsheet className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePrintBatch(batch.id)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                            title="Print Batch QR Stickers"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Print & Sticker Studio */}
      <div className="print:hidden grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-3 admin-card p-5 space-y-4">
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
                  onClick={() => handleLayoutChange(count)}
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
              type="button"
              onClick={() => selectedBatch && handleDownloadBatchQrPdf(selectedBatch)}
              disabled={!selectedBatch || downloadingPdfBatchId === selectedBatch?.id}
              className="w-full admin-btn-primary py-2.5 text-xs font-bold font-grotesk"
            >
              {downloadingPdfBatchId === selectedBatch?.id ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating QR PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Batch QR Sheet (PDF)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => selectedBatchId && adminApi.qr.exportBatchCsv(selectedBatchId)}
              disabled={!selectedBatchId}
              className="w-full admin-btn-secondary py-2.5 text-xs font-bold font-grotesk"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Download Batch Tags CSV</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-9 admin-card p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-[#1e2436] pb-3">
            <div>
              <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                A4 Vinyl Sheet Preview ({sheetLayout} Stickers per Sheet)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedBatch
                  ? `${selectedBatch.id} • ${selectedBatch.title} (${tags.length} QRs total)`
                  : 'Die-cut alignment ready for plotter / laser cutting'}
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              <span className="text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-900/40">
                Scale: 1:1 Print Ready
              </span>
            </div>
          </div>

          {tags.length > perSheet && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#141824] border border-slate-200 dark:border-[#1e2436] text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium">
                Showing {pageStartIdx + 1}–{Math.min(pageStartIdx + perSheet, tags.length)} of{' '}
                <strong className="font-mono">{tags.length}</strong> QR Stickers
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:border-blue-500 transition"
                  aria-label="Previous sheet page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 font-mono font-bold text-slate-700 dark:text-slate-200">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:border-blue-500 transition"
                  aria-label="Next sheet page"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="p-2.5 sm:p-4 bg-slate-100 dark:bg-[#0c0f17] rounded-xl border border-slate-200 dark:border-[#1e2436]">
            <div className={`grid ${previewGridClass} bg-white p-3 sm:p-6 rounded-lg shadow-inner min-h-[420px]`}>
              {tagsLoading ? (
                <div className="col-span-full flex items-center justify-center text-xs text-slate-400">
                  Loading QR stickers for batch...
                </div>
              ) : currentPageTags.length === 0 ? (
                <div className="col-span-full flex items-center justify-center text-xs text-slate-400">
                  Generate a QR batch first to preview printable stickers.
                </div>
              ) : (
                currentPageTags.map((t) => (
                  <EmergencyStickerCard
                    key={t.tagCode}
                    tagCode={t.tagCode}
                    qrSrc={qrImages[t.tagCode] || ''}
                    size={stickerSize}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Print-only Multi-Page Sticker Layout (All QR Codes in Selected Batch) */}
      <div className="hidden print:block">
        {allPrintPages.map((pageTags, pageIndex) => (
          <div
            key={`print-page-${pageIndex}`}
            className={`bg-white text-slate-900 ${pageIndex < allPrintPages.length - 1 ? 'break-after-page' : ''}`}
          >
            <div className="flex items-center justify-between border-b border-slate-300 pb-2 mb-3 text-xs">
              <div>
                <span className="font-bold">RideTag Batch: {selectedBatch?.id || selectedBatchId}</span>
                {selectedBatch?.title ? ` — ${selectedBatch.title}` : ''}
                {selectedBatch?.tagRange ? ` (${selectedBatch.tagRange})` : ''}
              </div>
              <div className="font-mono font-bold">
                Page {pageIndex + 1} of {allPrintPages.length}
              </div>
            </div>

            <div className={`grid ${printGridClass}`}>
              {pageTags.map((t) => (
                <EmergencyStickerCard
                  key={`print-${t.tagCode}`}
                  tagCode={t.tagCode}
                  qrSrc={qrImages[t.tagCode] || ''}
                  size={stickerSize}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
