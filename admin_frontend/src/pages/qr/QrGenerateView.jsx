import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  QrCode,
  Printer,
  Download,
  Eye,
  Copy,
  Check,
  RefreshCw,
  Sparkles,
  Search,
  CheckCircle2,
  X,
  ExternalLink
} from 'lucide-react';
import { adminApi } from '../../services/api';
import { getCustomerWebsiteUrl } from '../../services/apiConfig';
import EmergencyStickerCard from '../../components/EmergencyStickerCard';

export default function QrGenerateView() {
  const navigate = useNavigate();

  const [batches, setBatches] = useState([]);
  const [nextSerialByPrefix, setNextSerialByPrefix] = useState({ RT: 10001 });
  const [prefix, setPrefix] = useState('RT');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [batchTitle, setBatchTitle] = useState('Batch Pack 01');
  const [quantity, setQuantity] = useState(50);
  const [isGenerating, setIsGenerating] = useState(false);
  const [lastCreatedBatch, setLastCreatedBatch] = useState(null);

  const [previewStickerType, setPreviewStickerType] = useState('emergency');
  const [qrDataUrl, setQrDataUrl] = useState('');

  const [selectedBatch, setSelectedBatch] = useState(null);
  const [batchTags, setBatchTags] = useState([]);
  const [loadingTags, setLoadingTags] = useState(false);
  const [copiedCode, setCopiedCode] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const cleanPrefix = (prefix || 'RT').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'RT';
  const nextSerial = nextSerialByPrefix[cleanPrefix] || (cleanPrefix === 'RT' ? 10001 : 1001);

  const fetchBatches = useCallback(async () => {
    try {
      setError('');
      const res = await adminApi.qr.getBatches();
      const list = res.data?.batches || [];
      setBatches(list);
      setNextSerialByPrefix(res.data?.nextSerialByPrefix || { RT: res.data?.nextSerial || 10001 });
      setBatchTitle(`Batch Pack ${String(list.length + 1).padStart(2, '0')}`);
    } catch (err) {
      setError(err.message || 'Failed to load batches');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  const previewTagId = `${cleanPrefix}-${nextSerial}`;
  const previewScanUrl = `${getCustomerWebsiteUrl()}/scan/${previewTagId}`;
  const projectedEndNumber = nextSerial + quantity - 1;

  useEffect(() => {
    QRCode.toDataURL(previewScanUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' }
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('QR generation error:', err));
  }, [previewScanUrl]);

  const handleGenerateBatch = async (e) => {
    e.preventDefault();
    setIsGenerating(true);
    setError('');
    try {
      const res = await adminApi.qr.createBatch({
        title: batchTitle,
        quantity,
        prefix: cleanPrefix
      });
      setLastCreatedBatch(res.data);
      await fetchBatches();
      setTimeout(() => setLastCreatedBatch(null), 4500);
    } catch (err) {
      setError(err.message || 'Failed to generate batch');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleInspectBatch = async (batch) => {
    setSelectedBatch(batch);
    setLoadingTags(true);
    setBatchTags([]);
    try {
      const res = await adminApi.qr.getBatchTags(batch._id || batch.id, 50);
      setBatchTags(res.data?.tags || []);
    } catch (err) {
      setError(err.message || 'Failed to load batch tags');
    } finally {
      setLoadingTags(false);
    }
  };

  const handleCopy = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const filteredBatches = batches.filter(
    (b) =>
      b.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.tagRange.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-[#1e2436]">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider font-grotesk">
            <span>Master Management</span>
            <span>/</span>
            <span>QR Generate</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-grotesk tracking-tight mt-1">
            QR Code Generator
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Generate serialized batches of QR stickers. Serial numbers automatically continue from the last generated tag.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-xs font-mono shadow-2xs">
          <span className="text-slate-400 font-sans font-medium">Next Serial:</span>
          <span className="font-bold text-blue-600 dark:text-blue-400">{cleanPrefix}-{nextSerial}</span>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {lastCreatedBatch && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-between animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="font-bold font-grotesk text-sm">Batch Successfully Generated!</div>
              <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                Created {lastCreatedBatch.quantity} QR tags with range: <code className="font-mono font-bold">{lastCreatedBatch.tagRange}</code>
              </div>
            </div>
          </div>
          <button
            onClick={() => setLastCreatedBatch(null)}
            className="text-emerald-600 hover:text-emerald-900 dark:hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Generator & Live Sticker Preview */}
      <div id="generator-form" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 admin-card p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1e2436] pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                  Batch Generation Setup
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select quantity to generate. Serial numbering is fully automated.
                </p>
              </div>
            </div>

            <div className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900/40">
              Prefix: {cleanPrefix}
            </div>
          </div>

          <form onSubmit={handleGenerateBatch} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Batch Name / Title
                </label>
                <input
                  type="text"
                  value={batchTitle}
                  onChange={(e) => setBatchTitle(e.target.value)}
                  placeholder="e.g. Batch Pack 04"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-sans shadow-2xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Tag Prefix
                </label>
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                  list="generate-prefix-options"
                  placeholder="RT or MH"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  required
                />
                <datalist id="generate-prefix-options">
                  {Object.keys(nextSerialByPrefix).map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold font-grotesk text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Quantity of QR Stickers
                </label>
                <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                  {quantity} Stickers
                </span>
              </div>

              <div className="flex items-center gap-2 mb-2">
                {[25, 50, 100, 250, 500].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantity(q)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold font-grotesk border transition ${
                      quantity === q
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-white dark:bg-[#151926] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#22293e] hover:border-blue-400'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <input
                type="range"
                min="5"
                max="1000"
                step="5"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-200 dark:bg-[#22293e] rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>

            <div className="p-4 rounded-xl bg-slate-100 dark:bg-[#141824] border border-slate-200 dark:border-[#1e2436] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider font-grotesk">
                  Automated Sequence Preview
                </span>
                <span className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  Auto-Continuing
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <div className="text-[11px] text-slate-500">Starting Tag</div>
                  <div className="text-base font-mono font-bold text-slate-900 dark:text-white">
                    {cleanPrefix}-{nextSerial}
                  </div>
                </div>

                <div className="text-slate-400 font-bold px-2">➔</div>

                <div>
                  <div className="text-[11px] text-slate-500 text-right">Ending Tag</div>
                  <div className="text-base font-mono font-bold text-slate-900 dark:text-white text-right">
                    {cleanPrefix}-{projectedEndNumber}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200/80 dark:border-[#20273a] flex items-center justify-between text-xs">
                <span className="text-slate-500">Total Codes to be Generated:</span>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  {quantity} Tags
                </span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isGenerating}
                className="w-full admin-btn-primary py-3 text-sm font-bold font-grotesk"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Generating {quantity} QR Codes...</span>
                  </>
                ) : (
                  <>
                    <QrCode className="w-4 h-4" />
                    <span>Generate Batch of {quantity} QR Stickers</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Live Sticker Mockup */}
        <div className="lg:col-span-7 space-y-4">
          <div className="admin-card p-5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1e2436] pb-3 mb-4">
              <div>
                <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
                  Live Sticker Mockup
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time preview of the printed vinyl sticker
                </p>
              </div>

              <div className="flex rounded-lg p-0.5 bg-slate-100 dark:bg-[#161c2b] border border-slate-200 dark:border-[#22293e] text-xs font-bold font-grotesk">
                <button
                  type="button"
                  onClick={() => setPreviewStickerType('emergency')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    previewStickerType === 'emergency'
                      ? 'bg-white dark:bg-[#20273c] text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Emergency
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewStickerType('windshield')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    previewStickerType === 'windshield'
                      ? 'bg-white dark:bg-[#20273c] text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Windshield
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewStickerType('compact')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    previewStickerType === 'compact'
                      ? 'bg-white dark:bg-[#20273c] text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Compact
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-b from-slate-100 to-slate-200 dark:from-[#090c13] dark:to-[#121622] p-3 sm:p-5 rounded-2xl flex items-center justify-center border border-slate-200/80 dark:border-[#1e2436]">
              {previewStickerType === 'emergency' ? (
                <div className="w-full max-w-[600px]">
                  <EmergencyStickerCard
                    tagCode={previewTagId}
                    qrSrc={qrDataUrl}
                    size="lg"
                  />
                </div>
              ) : previewStickerType === 'windshield' ? (
                <div className="w-full max-w-[310px] bg-white text-slate-900 rounded-2xl p-4 shadow-xl border-4 border-blue-600 flex flex-col items-center text-center relative overflow-hidden">
                  <div className="w-full flex items-center justify-center border-b border-slate-200 pb-2 mb-3">
                    <div className="flex items-center gap-1.5 text-center">
                      <div className="w-6 h-6 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs font-black font-grotesk">
                        R
                      </div>
                      <span className="font-grotesk font-extrabold text-sm tracking-tight text-slate-900">
                        Ride<b className="text-blue-600 font-extrabold">Tag</b>
                      </span>
                    </div>
                  </div>

                  <div className="p-2 bg-white rounded-xl shadow-inner border border-slate-200 mb-2.5">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt="Vehicle QR Sticker Code" className="w-36 h-36 object-contain" />
                    ) : (
                      <div className="w-36 h-36 flex items-center justify-center bg-slate-50 text-slate-400">
                        <QrCode className="w-10 h-10 animate-pulse" />
                      </div>
                    )}
                  </div>

                  <div className="w-full bg-slate-50 rounded-xl p-2 border border-slate-200 mb-2">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 font-grotesk">
                      Sticker ID
                    </div>
                    <div className="text-base font-black font-mono tracking-wider text-slate-900">
                      {previewTagId}
                    </div>
                  </div>

                  <div className="text-[11px] font-bold text-slate-700 mb-0.5 leading-tight">
                    SCAN WITH ANY SMARTPHONE
                  </div>
                  <div className="text-[9px] text-slate-500 leading-tight">
                    To contact vehicle owner without exposing private mobile number
                  </div>
                </div>
              ) : (
                <div className="w-[240px] h-[240px] bg-white text-slate-900 rounded-3xl p-3.5 shadow-xl border-4 border-slate-900 flex flex-col items-center justify-between text-center relative overflow-hidden">
                  <div className="flex items-center gap-1">
                    <span className="font-grotesk font-black text-xs uppercase tracking-tight text-slate-900">
                      RideTag Protect
                    </span>
                  </div>

                  <div className="p-1 bg-white rounded-lg">
                    {qrDataUrl && (
                      <img src={qrDataUrl} alt="Compact QR" className="w-28 h-28 object-contain" />
                    )}
                  </div>

                  <div className="w-full">
                    <div className="text-xs font-mono font-black text-slate-900">
                      {previewTagId}
                    </div>
                    <div className="text-[9px] text-slate-500 font-medium">
                      Emergency Owner Contact
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Batch History Table */}
      <div className="admin-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1e2436] pb-3.5">
          <div>
            <h3 className="font-grotesk font-extrabold text-base text-slate-900 dark:text-white">
              Generated Batches Log
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Audit log of created sticker batches stored in warehouse stock
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search batch ID, name, or range..."
              className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-[#22293e] bg-white dark:bg-[#151926] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1e2436] text-[11px] font-bold font-grotesk text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-3">Batch ID</th>
                <th className="py-3 px-3">Batch Name</th>
                <th className="py-3 px-3">Created Date</th>
                <th className="py-3 px-3">Tag Range</th>
                <th className="py-3 px-3 text-center">Quantity</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1a2030]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    Loading batches...
                  </td>
                </tr>
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No batches generated yet.
                  </td>
                </tr>
              ) : (
                filteredBatches.map((batch) => (
                  <tr
                    key={batch.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-[#161c2b]/50 transition group"
                  >
                    <td className="py-3 px-3 font-mono text-slate-500 dark:text-slate-400">
                      {batch.id}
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
                      {batch.quantity} Tags
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleInspectBatch(batch)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="View Batch QR Codes"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => adminApi.qr.exportBatchCsv(batch.id)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="Download CSV"
                        >
                          <Download className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => navigate(`/qr/print?batch=${batch.id}`)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1c2234] rounded-lg transition"
                          title="Print Stickers"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch Details Modal */}
      {selectedBatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="admin-card w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#1e2436] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider font-grotesk text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-900/40">
                  {selectedBatch.id}
                </span>
                <h3 className="text-lg font-bold font-grotesk text-slate-900 dark:text-white mt-1">
                  {selectedBatch.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedBatch.quantity} Serialized Tags • Range: {selectedBatch.tagRange}
                </p>
              </div>

              <button
                onClick={() => setSelectedBatch(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-[#161c2b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-2">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider font-grotesk mb-2">
                Tags in this Batch
              </div>

              {loadingTags ? (
                <div className="text-xs text-slate-400 py-6 text-center">Loading batch tags...</div>
              ) : (
                batchTags.slice(0, 20).map((t, idx) => (
                  <div
                    key={t.tagCode}
                    className="p-3 rounded-xl border border-slate-200 dark:border-[#1e2436] bg-slate-50/60 dark:bg-[#141824] flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#1e2436] border border-slate-200 dark:border-[#2a334a] flex items-center justify-center font-mono font-bold text-slate-700 dark:text-slate-300">
                        #{idx + 1}
                      </div>
                      <div>
                        <div className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                          {t.tagCode}
                        </div>
                        <div className="text-[10px] text-slate-400 uppercase">{t.status}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopy(t.qrUrl)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#22293e] hover:bg-white dark:hover:bg-[#1a2030] text-slate-600 dark:text-slate-300 font-medium text-[11px] flex items-center gap-1"
                      >
                        {copiedCode === t.qrUrl ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-slate-400" />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>

                      <a
                        href={t.qrUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 text-slate-400 hover:text-blue-600"
                        title="Open Test Scan Page"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                ))
              )}

              {selectedBatch.quantity > 20 && (
                <div className="text-center py-2 text-xs text-slate-400 font-grotesk font-medium">
                  + {selectedBatch.quantity - 20} more tags in this batch (download CSV for full list)
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-[#1e2436] bg-slate-50 dark:bg-[#0f131d] flex items-center justify-between">
              <span className="text-xs text-slate-500 font-medium">
                {selectedBatch.status}
              </span>
              <button
                onClick={() => setSelectedBatch(null)}
                className="admin-btn-primary text-xs py-2 px-4"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
