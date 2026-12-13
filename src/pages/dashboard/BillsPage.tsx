import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BellRing,
  Bookmark,
  CheckCircle2,
  Download,
  FileText,
  GitCompare,
  History,
  Loader2,
  Receipt,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { ReadAloudButton } from '../../components/VoiceControls';
import { downloadBillAnalysisPdf } from '../../utils/pdfExport';
import type { BillComparisonResult } from '../../../shared/billMath';
import type { DueReminderItem } from '../../../shared/reminders';
import type { BillInterpretationResult, SavedAnalysisRecord } from '../../types';

interface BillsPageProps {
  savedAnalyses: SavedAnalysisRecord[];
  reminders?: DueReminderItem[];
  loading: boolean;
  onRefreshDashboard: () => Promise<void> | void;
  onNavigate?: (path: string) => void;
  initialAnalysisId?: string | null;
}

const MAX_BILL_BYTES = 10 * 1024 * 1024;
const ALLOWED_DOC_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

type BillType = 'electricity' | 'water' | 'property_tax';

export function BillsPage({
  savedAnalyses,
  reminders = [],
  loading,
  onRefreshDashboard,
  onNavigate,
  initialAnalysisId = null,
}: BillsPageProps) {
  const { lang, t } = useLanguage();
  const { authFetch } = useAuth();

  const [tab, setTab] = useState<'analyze' | 'compare' | 'history'>('analyze');

  // Analyze State
  const [billType, setBillType] = useState<BillType>('electricity');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [result, setResult] = useState<BillInterpretationResult | null>(null);
  const [savingBill, setSavingBill] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Compare State
  const savedBills = savedAnalyses.filter((a) => a.kind === 'bill');
  const savedComparisons = savedAnalyses.filter((a) => a.kind === 'comparison');
  const [compareType, setCompareType] = useState<BillType>('electricity');
  const [prevBillId, setPrevBillId] = useState('');
  const [currBillId, setCurrBillId] = useState('');
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareResponse, setCompareResponse] = useState<{
    billType: string;
    previousBill: { id: string; title: string; billingPeriod?: string };
    currentBill: { id: string; title: string; billingPeriod?: string };
    comparison: BillComparisonResult;
  } | null>(null);
  const [savingComparison, setSavingComparison] = useState(false);
  const [compareSavedMsg, setCompareSavedMsg] = useState<string | null>(null);

  // History view state
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!initialAnalysisId) return;
    const match = savedAnalyses.find((a) => a.id === initialAnalysisId);
    if (match && match.kind === 'bill' && match.summary) {
      setResult(match.summary as unknown as BillInterpretationResult);
      setBillType((match.billType as BillType) || 'electricity');
      setTab('analyze');
    } else if (match && match.kind === 'comparison') {
      setTab('history');
    }
  }, [initialAnalysisId, savedAnalyses]);

  const billTypeLabel = (type: string) => {
    if (type === 'water') return lang === 'hi' ? 'जल बिल' : 'Water Bill';
    if (type === 'property_tax') return lang === 'hi' ? 'संपत्ति कर' : 'Property Tax';
    return lang === 'hi' ? 'बिजली बिल' : 'Electricity Bill';
  };

  const handleFilePick = (nextFile: File | null) => {
    setFileError(null);
    setAnalyzeError(null);
    setSaveSuccess(null);
    if (!nextFile) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    if (!ALLOWED_DOC_MIMES.has(nextFile.type)) {
      setFileError(
        lang === 'hi'
          ? 'केवल PDF, JPG, या PNG फ़ाइल (अधिकतम 10 MB) स्वीकार की जाती है।'
          : 'Only PDF, JPG, or PNG files (max 10 MB) are accepted.'
      );
      return;
    }
    if (nextFile.size > MAX_BILL_BYTES) {
      setFileError(
        lang === 'hi'
          ? 'फ़ाइल का आकार 10 MB से अधिक नहीं होना चाहिए।'
          : 'File exceeds the 10 MB maximum size.'
      );
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(nextFile);
    setPreviewUrl(URL.createObjectURL(nextFile));
  };

  const handleAnalyze = async () => {
    if (!file) {
      setFileError(
        lang === 'hi' ? 'कृपया पहले एक बिल दस्तावेज़ चुनें।' : 'Please upload a bill document first.'
      );
      return;
    }
    setAnalyzing(true);
    setAnalyzeError(null);
    setSaveSuccess(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('billType', billType);
      form.append('language', lang);

      const res = await authFetch('/api/ai/analyze-bill', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bill interpretation failed.');
      setResult(data.analysis);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to interpret bill.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveBill = async () => {
    if (!result) return;
    setSavingBill(true);
    setSaveSuccess(null);
    try {
      const res = await authFetch('/api/analyses', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'bill',
          billType: result.billType || billType,
          title: `${result.issuer} (${result.billingPeriod || billTypeLabel(billType)})`,
          issuer: result.issuer || billTypeLabel(billType),
          amountDisplay: result.totalPayable || '—',
          dueDate: result.dueDate || '',
          statusFlag:
            result.worthChecking?.length > 0
              ? `${result.worthChecking.length} item(s) worth checking`
              : 'Reviewed',
          summary: result,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to save bill.');
      }
      setSaveSuccess(
        lang === 'hi'
          ? 'बिल व्याख्या आपके बिल इतिहास और सहेजे गए परिणामों में सहेज दी गई है।'
          : 'Bill breakdown saved to Bill History and Saved Results.'
      );
      await onRefreshDashboard();
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to save bill.');
    } finally {
      setSavingBill(false);
    }
  };

  const buildPlainTextReport = (r: BillInterpretationResult) => {
    const lines = [
      'JANSETU - SMART BILL INTERPRETER REPORT (PROTOTYPE)',
      '===================================================',
      `Bill Category: ${r.billType}`,
      `Issuer: ${r.issuer}`,
      `Account Reference: ${r.maskedAccountRef}`,
      `Billing Period: ${r.billingPeriod}`,
      `Due Date: ${r.dueDate}`,
      `Consumption: ${r.consumption}`,
      `Fixed Charges: ${r.fixedCharges}`,
      `Taxes & Surcharges: ${r.taxesAndSurcharges}`,
      `Previous Balance: ${r.outstandingBalance}`,
      `Total Payable: ${r.totalPayable}`,
      '',
      'PLAIN-LANGUAGE SUMMARY:',
      r.plainLanguageSummary,
      '',
      'LINE ITEMS:',
      ...r.lineItems.map((li) => `- ${li.label}: ${li.amount} (${li.explanation})`),
      '',
      'ITEMS WORTH CHECKING:',
      ...(r.worthChecking.length > 0 ? r.worthChecking.map((w) => `- ${w}`) : ['- None flagged']),
      '',
      'UNREADABLE / UNCERTAIN FIELDS:',
      ...(r.unreadableOrUncertainFields.length > 0
        ? r.unreadableOrUncertainFields.map((u) => `- ${u}`)
        : ['- None']),
      '',
      'Notice: JANSETU provides plain-language explanation only and does not verify official municipal tariffs or declare bills invalid.',
    ];
    return lines.join('\n');
  };

  const handleDownloadTxt = (r: BillInterpretationResult) => {
    const blob = new Blob([buildPlainTextReport(r)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jansetu-bill-${r.billType}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = (r: BillInterpretationResult) => {
    downloadBillAnalysisPdf(r, lang);
  };

  const buildBillSpeechText = (r: BillInterpretationResult) => {
    const parts = [
      `${r.issuer}.`,
      `${lang === 'hi' ? 'कुल देय राशि' : 'Total payable'}: ${r.totalPayable}.`,
      r.dueDate ? `${lang === 'hi' ? 'देय तिथि' : 'Due date'}: ${r.dueDate}.` : '',
      r.plainLanguageSummary,
      r.worthChecking.length > 0
        ? `${lang === 'hi' ? 'जांचने योग्य बिंदु:' : 'Worth checking:'} ${r.worthChecking.join('. ')}`
        : '',
    ];
    return parts.filter(Boolean).join(' ');
  };

  const billsOfSelectedCompareType = savedBills.filter(
    (b) => (b.billType || (b.summary?.billType as string) || 'electricity') === compareType
  );

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    setCompareError(null);
    setCompareResponse(null);
    setCompareSavedMsg(null);
    if (!prevBillId || !currBillId || prevBillId === currBillId) {
      setCompareError(
        lang === 'hi'
          ? 'कृपया तुलना करने के लिए एक ही श्रेणी के दो अलग-अलग सहेजे गए बिल चुनें।'
          : 'Please choose two different saved bills of the same utility type.'
      );
      return;
    }

    setComparing(true);
    try {
      const res = await authFetch('/api/bills/compare', {
        method: 'POST',
        body: JSON.stringify({ previousId: prevBillId, currentId: currBillId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Bill comparison failed.');
      setCompareResponse(data);
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Unable to compare bills.');
    } finally {
      setComparing(false);
    }
  };

  const handleSaveComparison = async () => {
    if (!compareResponse) return;
    setSavingComparison(true);
    setCompareSavedMsg(null);
    try {
      const c = compareResponse.comparison;
      const diffSign = c.amountDifference >= 0 ? '+' : '';
      const res = await authFetch('/api/analyses', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'comparison',
          billType: compareResponse.billType,
          title: `${compareResponse.previousBill.title} vs ${compareResponse.currentBill.title}`,
          issuer: billTypeLabel(compareResponse.billType),
          amountDisplay: `${diffSign}₹${c.amountDifference.toLocaleString('en-IN')}`,
          dueDate: new Date().toISOString().slice(0, 10),
          statusFlag:
            c.amountPercentChange !== null
              ? `${diffSign}${c.amountPercentChange}%`
              : 'Previous ₹0',
          summary: compareResponse,
        }),
      });
      if (!res.ok) throw new Error('Failed to save comparison.');
      setCompareSavedMsg(
        lang === 'hi' ? 'तुलना परिणाम सहेजा गया।' : 'Comparison saved to History & Saved Results.'
      );
      await onRefreshDashboard();
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Unable to save comparison.');
    } finally {
      setSavingComparison(false);
    }
  };

  const handleDeleteAnalysis = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await authFetch(`/api/analyses/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) await onRefreshDashboard();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary">
            {t.dashboard.navItems.bills}
          </h1>
          <p className="text-sm text-on-surface-variant mt-0.5">
            {lang === 'hi'
              ? 'बिजली, पानी और संपत्ति कर बिलों को सरल भाषा में समझें, बिलों की तुलना करें और रिपोर्ट डाउनलोड करें।'
              : 'Interpret electricity, water, or property tax bills with structured extraction, compare two saved bills, and export explanations.'}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-outline-variant/70 bg-surface-container-low p-1 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setTab('analyze')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md cursor-pointer ${
              tab === 'analyze' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'बिल विश्लेषण' : 'Analyze Bill'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('compare')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md cursor-pointer ${
              tab === 'compare' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'बिल तुलना' : 'Compare Bills'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md cursor-pointer ${
              tab === 'history' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi'
                ? `इतिहास (${savedBills.length + savedComparisons.length})`
                : `History (${savedBills.length + savedComparisons.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* In-App Bill & Document Due Reminders (moved from Overview) */}
      <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
        <div className="p-4 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
              <BellRing className="w-4 h-4 text-secondary shrink-0" />
              <span>{t.reminders.panelTitle}</span>
            </h2>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              {t.reminders.inAppOnlyNote}
            </p>
          </div>
          <span className="px-2 py-0.5 rounded text-xs font-bold bg-secondary/15 text-secondary tabular-nums">
            {reminders.length}
          </span>
        </div>

        {reminders.length === 0 ? (
          <div className="p-4 text-xs text-on-surface-variant space-y-1 bg-surface-container-lowest/40">
            <div className="font-semibold text-primary">{t.reminders.emptyTitle}</div>
            <p>{t.reminders.emptyBody}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:gap-px bg-outline-variant/30">
            {reminders.map((rem) => {
              const stageBadge =
                rem.stage === 'overdue'
                  ? t.reminders.overdueBadge
                  : rem.stage === '1d'
                  ? t.reminders.due1dBadge
                  : t.reminders.due3dBadge;
              const stageClass =
                rem.stage === 'overdue'
                  ? 'bg-error text-white'
                  : rem.stage === '1d'
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-tertiary-fixed text-on-tertiary-fixed-variant';

              return (
                <button
                  key={rem.id}
                  type="button"
                  onClick={() => {
                    const match = savedAnalyses.find((a) => a.id === rem.analysisId);
                    if (rem.kind === 'bill' && match && match.summary) {
                      setResult(match.summary as unknown as BillInterpretationResult);
                      setBillType((match.billType as BillType) || 'electricity');
                      setTab('analyze');
                    } else if (onNavigate) {
                      onNavigate(rem.linkPath);
                    }
                  }}
                  className="w-full text-left p-3.5 bg-surface-container-lowest hover:bg-surface-container/60 transition-colors cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${stageClass}`}>
                      {stageBadge}
                    </span>
                    <span className="text-[11px] font-semibold text-outline tabular-nums">
                      {rem.dueDateText}
                    </span>
                  </div>
                  <div className="font-semibold text-xs text-primary line-clamp-1">
                    {rem.title}
                  </div>
                  <div className="text-[11px] text-on-surface-variant flex items-center justify-between gap-2">
                    <span className="truncate">{rem.deadlineLabel}</span>
                    {rem.issuer && (
                      <span className="font-medium text-outline truncate max-w-[140px] shrink-0">
                        {rem.issuer}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* TAB 1: ANALYZE BILL */}
      {tab === 'analyze' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Upload Panel */}
          <div className="lg:col-span-5 bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-primary">
                {lang === 'hi' ? '1. बिल का प्रकार चुनें' : '1. Select Bill Type'}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['electricity', 'water', 'property_tax'] as const).map((bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => setBillType(bt)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      billType === bt
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface-container-low text-on-surface-variant border-outline-variant/60 hover:text-primary'
                    }`}
                  >
                    {billTypeLabel(bt)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-primary">
                {lang === 'hi' ? '2. बिल अपलोड करें (PDF/JPG/PNG, अधिकतम 10 MB)' : '2. Upload Bill (PDF/JPG/PNG, Max 10 MB)'}
              </label>

              {file && previewUrl ? (
                <div className="rounded-lg border border-outline-variant/70 overflow-hidden bg-surface-container-low">
                  {file.type === 'application/pdf' ? (
                    <div className="p-4 flex items-center gap-3">
                      <FileText className="w-8 h-8 text-primary shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-primary truncate">{file.name}</div>
                        <div className="text-[11px] text-on-surface-variant tabular-nums">
                          PDF · {(file.size / (1024 * 1024)).toFixed(2)} MB
                        </div>
                      </div>
                    </div>
                  ) : (
                    <img
                      src={previewUrl}
                      alt={lang === 'hi' ? 'अपलोड किए गए बिल का पूर्वावलोकन' : 'Uploaded bill preview'}
                      className="w-full max-h-60 object-contain bg-surface-container"
                    />
                  )}
                  <div className="p-2.5 border-t border-outline-variant/40 flex items-center justify-between text-xs">
                    <label className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-lowest text-primary font-semibold cursor-pointer">
                      {lang === 'hi' ? 'फ़ाइल बदलें' : 'Replace File'}
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        className="sr-only"
                        onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleFilePick(null)}
                      className="p-1 text-error cursor-pointer"
                      aria-label="Remove file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center h-48 rounded-lg border-2 border-dashed border-outline-variant/80 bg-surface-container-low hover:border-primary cursor-pointer p-5 text-center space-y-2">
                  <Upload className="w-7 h-7 text-primary" />
                  <div className="text-sm font-semibold text-primary">
                    {lang === 'hi' ? 'PDF, JPG या PNG बिल अपलोड करें' : 'Upload PDF, JPG, or PNG bill'}
                  </div>
                  <div className="text-xs text-on-surface-variant">
                    {lang === 'hi' ? 'अधिकतम 10 MB' : 'Max 10 MB · Processed securely via server'}
                  </div>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    className="sr-only"
                    onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                  />
                </label>
              )}

              {fileError && <p className="text-xs text-error font-medium">{fileError}</p>}
            </div>

            <div className="p-3 rounded-lg bg-tertiary-fixed/35 border border-outline-variant/60 text-[11px] text-on-tertiary-fixed-variant">
              {lang === 'hi'
                ? 'सूचना: जनसेतु टैरिफ दरें स्वयं नहीं बनाता और न ही किसी बिल को अमान्य घोषित करता है। यह केवल पढ़ने योग्य फ़ील्ड और जांच योग्य बिंदुओं को स्पष्ट करता है।'
                : 'Disclosure: JANSETU never invents utility tariff rates and never declares a bill invalid. Potential anomalies are flagged solely as worth checking.'}
            </div>

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || !file}
              className="w-full py-2.5 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {analyzing
                  ? lang === 'hi'
                    ? 'जेमिनी बिल पढ़ रहा है...'
                    : 'Interpreting Bill with Gemini...'
                  : lang === 'hi'
                  ? 'बिल का विश्लेषण करें'
                  : 'Interpret Bill'}
              </span>
            </button>

            {analyzeError && (
              <div className="p-3 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2 text-xs text-on-error-container">
                <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                <span>{analyzeError}</span>
              </div>
            )}
          </div>

          {/* Result Panel */}
          <div className="lg:col-span-7 bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 sm:p-6">
            {!result ? (
              <div className="py-16 text-center space-y-2 text-sm text-on-surface-variant">
                <Receipt className="w-8 h-8 text-outline mx-auto" />
                <div className="font-display font-bold text-primary">
                  {lang === 'hi' ? 'बिल विवरण यहाँ दिखाई देगा' : 'Structured Bill Breakdown'}
                </div>
                <p className="max-w-md mx-auto text-xs">
                  {lang === 'hi'
                    ? 'बिल अवधि, देय तिथि, खपत, निर्धारित शुल्क, कर और जांच योग्य बिंदुओं का स्पष्ट विवरण देखने के लिए बाईं ओर से बिल अपलोड करें।'
                    : 'Upload an electricity, water, or property tax bill on the left to extract period, due date, charges, taxes, and any unreadable fields.'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="p-3 rounded-lg bg-tertiary-fixed/40 border border-outline-variant/60 flex items-center gap-2 text-xs font-semibold text-on-tertiary-fixed-variant">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'hi'
                      ? 'AI सुझाव, उपयोग से पहले सत्यापित करें (AI suggestion, verify before use)'
                      : 'AI suggestion, verify before use'}
                  </span>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-secondary">
                      {billTypeLabel(result.billType)} · {result.maskedAccountRef}
                    </div>
                    <h2 className="font-display text-xl font-bold text-primary mt-0.5">
                      {result.issuer}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ReadAloudButton lang={lang} text={buildBillSpeechText(result)} />
                    <button
                      type="button"
                      onClick={handleSaveBill}
                      disabled={savingBill}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>
                        {savingBill
                          ? lang === 'hi'
                            ? 'सहेजा जा रहा है...'
                            : 'Saving...'
                          : lang === 'hi'
                          ? 'इतिहास में सहेजें'
                          : 'Save to History'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTxt(result)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.TXT</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(result)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Download PDF'}</span>
                    </button>
                  </div>
                </div>

                {saveSuccess && (
                  <div className="p-3 rounded-lg bg-primary/10 border border-primary/25 flex items-center gap-2 text-xs text-primary font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{saveSuccess}</span>
                  </div>
                )}

                {/* Key Numbers */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs">
                  <div>
                    <div className="text-outline">{lang === 'hi' ? 'कुल देय राशि' : 'Total Payable'}</div>
                    <div className="font-display text-lg font-bold text-primary mt-0.5 tabular-nums">
                      {result.totalPayable}
                    </div>
                  </div>
                  <div>
                    <div className="text-outline">{lang === 'hi' ? 'बिल अवधि' : 'Billing Period'}</div>
                    <div className="font-semibold text-primary mt-0.5">{result.billingPeriod}</div>
                  </div>
                  <div>
                    <div className="text-outline">{lang === 'hi' ? 'देय तिथि' : 'Due Date'}</div>
                    <div className="font-semibold text-secondary mt-0.5">{result.dueDate}</div>
                  </div>
                  <div>
                    <div className="text-outline">{lang === 'hi' ? 'खपत / यूनिट' : 'Consumption'}</div>
                    <div className="font-semibold text-primary mt-0.5 tabular-nums">
                      {result.consumption}
                    </div>
                  </div>
                  <div>
                    <div className="text-outline">{lang === 'hi' ? 'निर्धारित शुल्क' : 'Fixed Charges'}</div>
                    <div className="font-semibold text-primary mt-0.5 tabular-nums">
                      {result.fixedCharges}
                    </div>
                  </div>
                  <div>
                    <div className="text-outline">{lang === 'hi' ? 'कर और अधिभार' : 'Taxes & Surcharges'}</div>
                    <div className="font-semibold text-primary mt-0.5 tabular-nums">
                      {result.taxesAndSurcharges}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-3 pt-2 border-t border-outline-variant/30 flex items-center justify-between">
                    <span className="text-outline">
                      {lang === 'hi' ? 'पिछला बकाया / शेष' : 'Outstanding Balance'}
                    </span>
                    <span className="font-semibold text-primary tabular-nums">
                      {result.outstandingBalance}
                    </span>
                  </div>
                </div>

                {/* Plain Language Summary */}
                <div className="space-y-1.5">
                  <h3 className="font-display text-sm font-bold text-primary">
                    {lang === 'hi' ? 'सरल भाषा सारांश' : 'Plain-Language Summary'}
                  </h3>
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {result.plainLanguageSummary}
                  </p>
                </div>

                {/* Line Items */}
                {result.lineItems.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-display text-sm font-bold text-primary">
                      {lang === 'hi' ? 'प्रमुख शुल्क विवरण' : 'Extracted Line Items'}
                    </h3>
                    <div className="border border-outline-variant/50 rounded-lg divide-y divide-outline-variant/30 overflow-hidden">
                      {result.lineItems.map((li, idx) => (
                        <div key={`${li.label}-${idx}`} className="p-3 bg-surface-container-low/50 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-primary">{li.label}</span>
                            <span className="font-bold text-primary tabular-nums">{li.amount}</span>
                          </div>
                          {li.explanation && (
                            <p className="text-on-surface-variant mt-0.5">{li.explanation}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Worth Checking & Unreadable Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-tertiary-fixed/35 border border-outline-variant/60 space-y-2">
                    <h4 className="text-xs font-bold text-on-tertiary-fixed-variant flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{lang === 'hi' ? 'जांचने योग्य बिंदु (प्रमाण नहीं)' : 'Worth Checking'}</span>
                    </h4>
                    {result.worthChecking.length === 0 ? (
                      <p className="text-xs text-on-surface-variant">
                        {lang === 'hi' ? 'कोई विशेष विसंगति नहीं मिली।' : 'No unusual items flagged.'}
                      </p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-on-surface-variant">
                        {result.worthChecking.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant/60 space-y-2">
                    <h4 className="text-xs font-bold text-primary">
                      {lang === 'hi'
                        ? 'अपठनीय या अनिश्चित फ़ील्ड'
                        : 'Unreadable or Uncertain Fields'}
                    </h4>
                    {result.unreadableOrUncertainFields.length === 0 ? (
                      <p className="text-xs text-on-surface-variant">
                        {lang === 'hi' ? 'सभी मुख्य फ़ील्ड स्पष्ट रूप से पढ़े गए।' : 'All key fields appeared legible.'}
                      </p>
                    ) : (
                      <ul className="list-disc pl-4 space-y-1 text-xs text-on-surface-variant">
                        {result.unreadableOrUncertainFields.map((u, i) => (
                          <li key={i}>{u}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COMPARE BILLS (Deterministic Code Calculation) */}
      {tab === 'compare' && (
        <div className="max-w-[920px] space-y-6">
          <form
            onSubmit={handleCompare}
            className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 sm:p-6 space-y-5"
          >
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-primary">
                {lang === 'hi' ? 'दो सहेजे गए बिलों की तुलना करें' : 'Compare Two Saved Bills'}
              </h2>
              <p className="text-xs text-on-surface-variant">
                {lang === 'hi'
                  ? 'अंतर और प्रतिशत परिवर्तन की गणना कोड में ((वर्तमान - पिछला) / पिछला × 100) सूत्र से की जाती है।'
                  : 'All arithmetic difference and percentage change calculations ((current - previous) / previous * 100) are executed deterministically in code.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-primary mb-1.5">
                {lang === 'hi' ? 'बिल श्रेणी चुनें' : 'Utility Category'}
              </label>
              <div className="flex flex-wrap gap-2">
                {(['electricity', 'water', 'property_tax'] as const).map((bt) => (
                  <button
                    key={bt}
                    type="button"
                    onClick={() => {
                      setCompareType(bt);
                      setPrevBillId('');
                      setCurrBillId('');
                      setCompareResponse(null);
                      setCompareError(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      compareType === bt
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface-container-low text-on-surface-variant border-outline-variant/60'
                    }`}
                  >
                    {billTypeLabel(bt)}
                  </button>
                ))}
              </div>
            </div>

            {billsOfSelectedCompareType.length < 2 ? (
              <div className="p-6 rounded-lg bg-surface-container-low border border-outline-variant/50 text-sm text-on-surface-variant space-y-2">
                <p>
                  {lang === 'hi'
                    ? `तुलना करने के लिए इस श्रेणी (${billTypeLabel(compareType)}) में कम से कम 2 सहेजे गए बिल होने आवश्यक हैं। वर्तमान में ${billsOfSelectedCompareType.length} सहेजे गए हैं।`
                    : `You need at least 2 saved ${billTypeLabel(
                        compareType
                      )} records to compare. Currently ${billsOfSelectedCompareType.length} saved.`}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('analyze')}
                  className="text-xs font-bold text-primary hover:underline cursor-pointer"
                >
                  {lang === 'hi' ? 'नया बिल विश्लेषित करके सहेजें →' : 'Analyze & save bills first →'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'पिछला बिल (आधार)' : 'Previous Bill (Baseline)'}
                  </label>
                  <select
                    value={prevBillId}
                    onChange={(e) => setPrevBillId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  >
                    <option value="">
                      {lang === 'hi' ? '-- पिछला बिल चुनें --' : '-- Select Previous Bill --'}
                    </option>
                    {billsOfSelectedCompareType.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title} ({b.amountDisplay})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'वर्तमान बिल' : 'Current Bill'}
                  </label>
                  <select
                    value={currBillId}
                    onChange={(e) => setCurrBillId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  >
                    <option value="">
                      {lang === 'hi' ? '-- वर्तमान बिल चुनें --' : '-- Select Current Bill --'}
                    </option>
                    {billsOfSelectedCompareType.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title} ({b.amountDisplay})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {compareError && (
              <div className="p-3 rounded-lg bg-error-container/50 border border-error/30 text-xs text-on-error-container">
                {compareError}
              </div>
            )}

            {billsOfSelectedCompareType.length >= 2 && (
              <button
                type="submit"
                disabled={comparing}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
              >
                {comparing ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
                <span>{lang === 'hi' ? 'तुलना गणना करें' : 'Calculate Comparison'}</span>
              </button>
            )}
          </form>

          {compareResponse && (
            <div className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-primary">
                  {lang === 'hi' ? 'तुलना परिणाम' : 'Deterministic Comparison Result'}
                </h3>
                <button
                  type="button"
                  onClick={handleSaveComparison}
                  disabled={savingComparison}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'तुलना सहेजें' : 'Save Comparison'}</span>
                </button>
              </div>

              {compareSavedMsg && (
                <div className="p-3 rounded bg-primary/10 border border-primary/25 text-xs text-primary font-semibold">
                  {compareSavedMsg}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs">
                <div>
                  <div className="text-outline">{lang === 'hi' ? 'पिछली राशि' : 'Previous Amount'}</div>
                  <div className="font-display text-lg font-bold text-primary mt-0.5 tabular-nums">
                    ₹{compareResponse.comparison.previousAmount.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-outline">{lang === 'hi' ? 'वर्तमान राशि' : 'Current Amount'}</div>
                  <div className="font-display text-lg font-bold text-primary mt-0.5 tabular-nums">
                    ₹{compareResponse.comparison.currentAmount.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-outline">{lang === 'hi' ? 'राशि अंतर' : 'Amount Difference'}</div>
                  <div className="font-display text-lg font-bold text-secondary mt-0.5 tabular-nums">
                    {compareResponse.comparison.amountDifference >= 0 ? '+' : ''}₹
                    {compareResponse.comparison.amountDifference.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div className="text-outline">{lang === 'hi' ? 'प्रतिशत परिवर्तन' : 'Percent Change'}</div>
                  <div className="font-display text-lg font-bold text-primary mt-0.5 tabular-nums">
                    {compareResponse.comparison.zeroPreviousAmountHandled
                      ? lang === 'hi'
                        ? 'लागू नहीं (पिछला ₹0)'
                        : 'N/A (Previous ₹0)'
                      : `${compareResponse.comparison.amountPercentChange! >= 0 ? '+' : ''}${
                          compareResponse.comparison.amountPercentChange
                        }%`}
                  </div>
                </div>
              </div>

              {compareResponse.comparison.consumptionDifference !== null && (
                <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs flex flex-wrap items-center justify-between gap-4">
                  <span>
                    {lang === 'hi' ? 'खपत अंतर:' : 'Consumption Delta:'}{' '}
                    <strong className="text-primary tabular-nums">
                      {compareResponse.comparison.consumptionDifference >= 0 ? '+' : ''}
                      {compareResponse.comparison.consumptionDifference}
                    </strong>
                  </span>
                  <span>
                    {lang === 'hi' ? 'खपत % परिवर्तन:' : 'Consumption % Change:'}{' '}
                    <strong className="text-primary tabular-nums">
                      {compareResponse.comparison.consumptionPercentChange === null
                        ? 'N/A (Previous 0)'
                        : `${compareResponse.comparison.consumptionPercentChange >= 0 ? '+' : ''}${
                            compareResponse.comparison.consumptionPercentChange
                          }%`}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BILL HISTORY */}
      {tab === 'history' && (
        <div className="space-y-4">
          {loading ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/40 flex items-center justify-center gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>{t.dashboard.loadingText}</span>
            </div>
          ) : savedBills.length === 0 && savedComparisons.length === 0 ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/40 text-center space-y-2">
              <h2 className="font-display text-base font-bold text-primary">
                {t.dashboard.emptyAnalysesTitle}
              </h2>
              <p className="text-sm text-on-surface-variant">{t.dashboard.emptyAnalysesBody}</p>
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 divide-y divide-outline-variant/30 overflow-hidden">
              {[...savedBills, ...savedComparisons].map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded bg-surface-container font-semibold text-primary">
                        {item.kind === 'comparison'
                          ? lang === 'hi'
                            ? 'तुलना'
                            : 'Comparison'
                          : billTypeLabel(item.billType)}
                      </span>
                      <span className="text-outline">{item.issuer}</span>
                      {item.dueDate && <span className="text-secondary tabular-nums">{item.dueDate}</span>}
                    </div>
                    <div className="font-display font-bold text-base text-primary truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-on-surface-variant">{item.statusFlag}</div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-display font-bold text-base text-primary tabular-nums">
                      {item.amountDisplay || '—'}
                    </span>
                    {item.kind === 'bill' && item.summary && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setResult(item.summary as unknown as BillInterpretationResult);
                            setBillType((item.billType as BillType) || 'electricity');
                            setTab('analyze');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                        >
                          {lang === 'hi' ? 'खोलें' : 'Open'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadPdf(item.summary as unknown as BillInterpretationResult)
                          }
                          className="p-2 rounded-lg border border-outline-variant text-primary hover:bg-surface-container cursor-pointer"
                          title="Download PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => handleDeleteAnalysis(item.id)}
                      className="p-2 rounded-lg text-outline hover:text-error hover:bg-error-container/30 cursor-pointer disabled:opacity-50"
                      aria-label="Delete saved analysis"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
