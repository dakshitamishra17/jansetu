import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Download,
  FileText,
  History,
  Loader2,
  Receipt,
  Scale,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { ReadAloudButton } from '../../components/VoiceControls';
import { downloadDocumentChecklistPdf } from '../../utils/pdfExport';
import type { ChecklistItem, DocumentAnalysisResult, SavedAnalysisRecord } from '../../types';

interface DocumentsPageProps {
  savedAnalyses: SavedAnalysisRecord[];
  loading: boolean;
  onRefreshDashboard: () => Promise<void> | void;
  onNavigate?: (path: string) => void;
  initialAnalysisId?: string | null;
}

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

export function DocumentsPage({
  savedAnalyses,
  loading,
  onRefreshDashboard,
  onNavigate,
  initialAnalysisId = null,
}: DocumentsPageProps) {
  const { lang, t } = useLanguage();
  const { authFetch } = useAuth();

  const [tab, setTab] = useState<'analyze' | 'checklists' | 'history'>('analyze');

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentAnalysisResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingChecklistId, setUpdatingChecklistId] = useState<string | null>(null);

  const savedDocs = savedAnalyses.filter((a) => a.kind === 'document');
  const savedTariffAnalyses = savedAnalyses.filter((a) => a.kind !== 'document');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!initialAnalysisId) return;
    const match = savedDocs.find((a) => a.id === initialAnalysisId);
    if (match && match.summary) {
      setResult(match.summary as unknown as DocumentAnalysisResult);
      setTab('analyze');
    }
  }, [initialAnalysisId, savedDocs]);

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
    if (!ALLOWED_MIMES.has(nextFile.type)) {
      setFileError(
        lang === 'hi'
          ? 'केवल PDF, JPG या PNG फ़ाइल (अधिकतम 10 MB) स्वीकार की जाती है।'
          : 'Only PDF, JPG, or PNG files (max 10 MB) are accepted.'
      );
      return;
    }
    if (nextFile.size > MAX_DOC_BYTES) {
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
        lang === 'hi'
          ? 'कृपया पहले एक सरकारी फॉर्म, नोटिस या पत्र अपलोड करें।'
          : 'Please upload a form, notice, or official letter first.'
      );
      return;
    }

    setAnalyzing(true);
    setAnalyzeError(null);
    setSaveSuccess(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('language', lang);

      const res = await authFetch('/api/ai/analyze-document', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Document analysis failed.');
      setResult(data.analysis);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to analyze document.');
    } finally {
      setAnalyzing(false);
    }
  };

  const buildChecklistFromResult = (r: DocumentAnalysisResult): ChecklistItem[] => {
    const items: ChecklistItem[] = [];
    r.requiredActions.forEach((act, idx) => {
      items.push({
        id: `act_${idx}`,
        text: act.action,
        sourceRef: act.sourceReference,
        completed: false,
      });
    });
    r.supportingDocuments.forEach((doc, idx) => {
      items.push({
        id: `sup_${idx}`,
        text: `${doc.documentName}${doc.notes ? ` (${doc.notes})` : ''}`,
        sourceRef: doc.sourceReference,
        completed: false,
      });
    });
    return items;
  };

  const handleSaveDocument = async () => {
    if (!result) return;
    setSaving(true);
    setSaveSuccess(null);
    try {
      const checklist = buildChecklistFromResult(result);
      const firstDeadline = result.deadlines[0]?.dateText || '';
      const hasUnreadable =
        result.deadlines.some((d) => !d.isReadable) || result.missingOrUnreadableNotes.length > 0;

      const res = await authFetch('/api/analyses', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'document',
          title: result.documentType || 'Official Document',
          issuer: result.issuingAuthority || 'Government Authority',
          amountDisplay: `${checklist.length} action(s)`,
          dueDate: firstDeadline,
          statusFlag: hasUnreadable ? 'Check unreadable dates' : 'Checklist ready',
          summary: result,
          checklist,
          deadlines: result.deadlines,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to save document.');
      }
      setSaveSuccess(
        lang === 'hi'
          ? 'दस्तावेज़ विश्लेषण और इंटरैक्टिव चेकलिस्ट सहेजे गए।'
          : 'Document analysis and interactive checklist saved.'
      );
      await onRefreshDashboard();
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to save document.');
    } finally {
      setSaving(false);
    }
  };

  const toggleChecklistItem = async (doc: SavedAnalysisRecord, itemId: string) => {
    const nextChecklist = doc.checklist.map((item) =>
      item.id === itemId ? { ...item, completed: !item.completed } : item
    );
    setUpdatingChecklistId(doc.id);
    try {
      const res = await authFetch(`/api/analyses/${encodeURIComponent(doc.id)}/checklist`, {
        method: 'PATCH',
        body: JSON.stringify({ checklist: nextChecklist }),
      });
      if (res.ok) await onRefreshDashboard();
    } finally {
      setUpdatingChecklistId(null);
    }
  };

  const handleDelete = async (id: string) => {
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
            {t.dashboard.navItems.documents}
          </h1>
          <p className="text-sm text-on-surface-variant mt-0.5">
            {lang === 'hi'
              ? 'सरकारी फॉर्म, नोटिस और परिपत्रों को सरल भाषा, स्रोत संदर्भ, समय-सीमा और चेकलिस्ट में बदलें।'
              : 'Decode government forms, notices, and circulars into plain language with source references, deadlines, and interactive checklists.'}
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
            <FileText className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'दस्तावेज़ पढ़ें' : 'Analyze Document'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('checklists')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md cursor-pointer ${
              tab === 'checklists' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'चेकलिस्ट एवं तिथियां' : 'Checklists & Deadlines'}</span>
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
              {lang === 'hi' ? `इतिहास (${savedDocs.length})` : `History (${savedDocs.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Persistent Legal / Submission Disclaimer */}
      <div className="p-3.5 rounded-lg bg-tertiary-fixed/35 border border-outline-variant/60 flex items-start gap-2.5 text-xs text-on-tertiary-fixed-variant">
        <Scale className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          {lang === 'hi'
            ? 'महत्वपूर्ण सूचना: यह मार्गदर्शन केवल जानकारी के लिए है, यह कानूनी सलाह नहीं है। जनसेतु कोई सरकारी फॉर्म सबमिट नहीं करता है।'
            : 'Notice: Plain-language guidance only — not legal advice. JANSETU does not submit official forms on your behalf.'}
        </span>
      </div>

      {/* TAB 1: ANALYZE DOCUMENT */}
      {tab === 'analyze' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Upload Panel */}
          <div className="lg:col-span-5 bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 space-y-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-primary">
              {lang === 'hi'
                ? 'सरकारी फॉर्म, नोटिस या पत्र अपलोड करें (PDF/JPG/PNG, अधिकतम 10 MB)'
                : 'Upload Official Form, Notice, or Letter (PDF/JPG/PNG, Max 10 MB)'}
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
                    alt={lang === 'hi' ? 'अपलोड दस्तावेज़ पूर्वावलोकन' : 'Uploaded document preview'}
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
                  {lang === 'hi' ? 'PDF, JPG या PNG दस्तावेज़ चुनें' : 'Choose PDF, JPG, or PNG document'}
                </div>
                <div className="text-xs text-on-surface-variant">
                  {lang === 'hi' ? 'अधिकतम 10 MB' : 'Max 10 MB · Server-side Gemini analysis'}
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
                    ? 'दस्तावेज़ पढ़ा जा रहा है...'
                    : 'Analyzing Document with Gemini...'
                  : lang === 'hi'
                  ? 'सरल व्याख्या प्राप्त करें'
                  : 'Explain Document'}
              </span>
            </button>

            {analyzeError && (
              <div className="p-3 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2 text-xs text-on-error-container">
                <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                <span>{analyzeError}</span>
              </div>
            )}
          </div>

          {/* Analysis Result Panel */}
          <div className="lg:col-span-7 bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 sm:p-6">
            {!result ? (
              <div className="py-16 text-center space-y-2 text-sm text-on-surface-variant">
                <FileText className="w-8 h-8 text-outline mx-auto" />
                <div className="font-display font-bold text-primary">
                  {lang === 'hi' ? 'दस्तावेज़ विश्लेषण यहाँ दिखेगा' : 'Structured Document Breakdown'}
                </div>
                <p className="max-w-md mx-auto text-xs">
                  {lang === 'hi'
                    ? 'प्रत्येक आवश्यक कदम, अनिवार्य फ़ील्ड, सहायक दस्तावेज़ और समय-सीमा को मूल दस्तावेज़ के संदर्भ के साथ यहाँ दिखाया जाएगा।'
                    : 'Required actions, mandatory form fields, supporting documents, and deadlines will appear here tied to document source references.'}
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
                      {result.issuingAuthority}
                    </div>
                    <h2 className="font-display text-xl font-bold text-primary mt-0.5">
                      {result.documentType}
                    </h2>
                    <p className="text-xs text-on-surface-variant mt-1">{result.purpose}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ReadAloudButton
                      lang={lang}
                      text={[
                        `${result.documentType}. ${result.issuingAuthority}.`,
                        result.plainLanguageSummary,
                        result.requiredActions.length > 0
                          ? `${lang === 'hi' ? 'आवश्यक कार्यवाही:' : 'Required actions:'} ${result.requiredActions
                              .map((a) => a.action)
                              .join('. ')}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        downloadDocumentChecklistPdf({
                          title: result.documentType,
                          issuer: result.issuingAuthority,
                          purpose: result.purpose,
                          plainLanguageSummary: result.plainLanguageSummary,
                          deadlines: result.deadlines,
                          checklist: buildChecklistFromResult(result),
                          submissionInstructions: result.submissionInstructions,
                          missingOrUnreadableNotes: result.missingOrUnreadableNotes,
                          lang,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Download PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDocument}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>
                        {saving
                          ? lang === 'hi'
                            ? 'सहेजा जा रहा है...'
                            : 'Saving...'
                          : lang === 'hi'
                          ? 'चेकलिस्ट के साथ सहेजें'
                          : 'Save with Checklist'}
                      </span>
                    </button>
                  </div>
                </div>

                {saveSuccess && (
                  <div className="p-3 rounded-lg bg-primary/10 border border-primary/25 flex items-center gap-2 text-xs text-primary font-semibold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{saveSuccess}</span>
                  </div>
                )}

                <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm text-on-surface leading-relaxed">
                  {result.plainLanguageSummary}
                </div>

                {/* Deadlines */}
                {result.deadlines.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-display text-sm font-bold text-primary flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'महत्वपूर्ण तिथियां / समय-सीमा' : 'Deadlines & Key Dates'}</span>
                    </h3>
                    <div className="space-y-2">
                      {result.deadlines.map((d, i) => (
                        <div
                          key={i}
                          className={`p-3 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                            d.isReadable
                              ? 'bg-surface-container-low border-outline-variant/50'
                              : 'bg-error-container/30 border-error/30'
                          }`}
                        >
                          <div>
                            <div className="font-semibold text-primary">{d.label}</div>
                            <div className="text-[11px] text-outline">{d.sourceReference}</div>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-secondary tabular-nums">{d.dateText}</span>
                            {!d.isReadable && (
                              <div className="text-[10px] font-bold text-error">
                                {lang === 'hi' ? 'अस्पष्ट / अपठनीय तिथि' : 'Unreadable / Missing Date'}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Required Actions */}
                {result.requiredActions.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-display text-sm font-bold text-primary">
                      {lang === 'hi' ? 'आवश्यक कार्यवाही' : 'Required Actions'}
                    </h3>
                    <ul className="space-y-2">
                      {result.requiredActions.map((act, i) => (
                        <li
                          key={i}
                          className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs flex items-start justify-between gap-3"
                        >
                          <span className="text-on-surface font-medium">{act.action}</span>
                          <span className="px-2 py-0.5 rounded bg-surface-container text-[10px] font-mono text-primary shrink-0">
                            {act.sourceReference}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Mandatory Fields & Supporting Docs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="font-display text-sm font-bold text-primary">
                      {lang === 'hi' ? 'अनिवार्य फ़ील्ड' : 'Mandatory Fields'}
                    </h3>
                    {result.mandatoryFields.length === 0 ? (
                      <p className="text-xs text-on-surface-variant">None extracted.</p>
                    ) : (
                      <div className="space-y-2">
                        {result.mandatoryFields.map((mf, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded bg-surface-container-low border border-outline-variant/40 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-primary">{mf.fieldName}</span>
                              <span className="text-[10px] font-mono text-outline">
                                {mf.sourceReference}
                              </span>
                            </div>
                            <p className="text-on-surface-variant">{mf.guidance}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display text-sm font-bold text-primary">
                      {lang === 'hi' ? 'सहायक दस्तावेज़' : 'Supporting Documents'}
                    </h3>
                    {result.supportingDocuments.length === 0 ? (
                      <p className="text-xs text-on-surface-variant">None extracted.</p>
                    ) : (
                      <div className="space-y-2">
                        {result.supportingDocuments.map((sd, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded bg-surface-container-low border border-outline-variant/40 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-primary">{sd.documentName}</span>
                              <span className="text-[10px] font-mono text-outline">
                                {sd.sourceReference}
                              </span>
                            </div>
                            {sd.notes && <p className="text-on-surface-variant">{sd.notes}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Submission Instructions & Unreadable */}
                <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs space-y-1">
                  <div className="font-bold text-primary">
                    {lang === 'hi' ? 'जमा करने की प्रक्रिया' : 'Submission Instructions'}
                  </div>
                  <p className="text-on-surface-variant">{result.submissionInstructions}</p>
                </div>

                {result.missingOrUnreadableNotes.length > 0 && (
                  <div className="p-4 rounded-lg bg-error-container/30 border border-error/30 text-xs space-y-1.5">
                    <div className="font-bold text-error flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      <span>
                        {lang === 'hi'
                          ? 'अनुपलब्ध या अपठनीय भाग'
                          : 'Missing or Unreadable Sections'}
                      </span>
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-on-surface-variant">
                      {result.missingOrUnreadableNotes.map((n, idx) => (
                        <li key={idx}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CHECKLISTS & DEADLINES */}
      {tab === 'checklists' && (
        <div className="space-y-6">
          {loading ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/40 flex items-center justify-center gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>{t.dashboard.loadingText}</span>
            </div>
          ) : savedDocs.length === 0 ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/40 text-center space-y-2">
              <p className="font-display font-bold text-primary">
                {lang === 'hi' ? 'अभी कोई दस्तावेज़ चेकलिस्ट नहीं है' : 'No saved document checklists yet'}
              </p>
              <p className="text-sm text-on-surface-variant">
                {lang === 'hi'
                  ? 'किसी सरकारी फॉर्म या नोटिस का विश्लेषण करके सहेजें ताकि इंटरैक्टिव चेकलिस्ट यहाँ दिखाई दे।'
                  : 'Analyze and save a government notice or form to manage its preparation checklist and deadlines here.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {savedDocs.map((doc) => {
                const doneCount = doc.checklist.filter((c) => c.completed).length;
                return (
                  <section
                    key={doc.id}
                    className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-secondary">{doc.issuer}</div>
                        <h2 className="font-display text-lg font-bold text-primary">{doc.title}</h2>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const sum = doc.summary as unknown as DocumentAnalysisResult | null;
                            downloadDocumentChecklistPdf({
                              title: doc.title,
                              issuer: doc.issuer,
                              purpose: sum?.purpose,
                              plainLanguageSummary: sum?.plainLanguageSummary,
                              deadlines: doc.deadlines,
                              checklist: doc.checklist,
                              submissionInstructions: sum?.submissionInstructions,
                              missingOrUnreadableNotes: sum?.missingOrUnreadableNotes,
                              lang,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Download PDF'}</span>
                        </button>
                        <span className="px-2.5 py-1 rounded bg-surface-container text-xs font-bold text-primary tabular-nums">
                          {doneCount}/{doc.checklist.length}
                        </span>
                      </div>
                    </div>

                    {doc.deadlines.length > 0 && (
                      <div className="p-3 rounded bg-tertiary-fixed/30 border border-outline-variant/50 space-y-1 text-xs">
                        <div className="font-bold text-primary">
                          {lang === 'hi' ? 'समय-सीमाएं:' : 'Deadlines:'}
                        </div>
                        {doc.deadlines.map((d, i) => (
                          <div key={i} className="flex items-center justify-between gap-2">
                            <span>{d.label}</span>
                            <span className="font-semibold text-secondary">{d.dateText}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2">
                      {doc.checklist.map((item) => (
                        <label
                          key={item.id}
                          className="flex items-start gap-2.5 p-2.5 rounded bg-surface-container-low border border-outline-variant/40 text-xs cursor-pointer hover:bg-surface-container/60"
                        >
                          <input
                            type="checkbox"
                            checked={item.completed}
                            disabled={updatingChecklistId === doc.id}
                            onChange={() => toggleChecklistItem(doc, item.id)}
                            className="mt-0.5 rounded border-outline-variant text-primary focus:ring-primary"
                          />
                          <div className="flex-1">
                            <span
                              className={
                                item.completed
                                  ? 'line-through text-outline'
                                  : 'text-on-surface font-medium'
                              }
                            >
                              {item.text}
                            </span>
                            {item.sourceRef && (
                              <span className="ml-2 text-[10px] font-mono text-outline">
                                [{item.sourceRef}]
                              </span>
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DOCUMENT & TARIFF HISTORY */}
      {tab === 'history' && (
        <div className="space-y-6">
          {savedDocs.length === 0 ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/40 text-center text-sm text-on-surface-variant">
              {lang === 'hi' ? 'कोई सहेजा गया दस्तावेज़ विश्लेषण नहीं है।' : 'No saved document analyses yet.'}
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 divide-y divide-outline-variant/30 overflow-hidden">
              {savedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs font-semibold text-secondary">{doc.issuer}</div>
                    <div className="font-display font-bold text-base text-primary">{doc.title}</div>
                    <div className="text-xs text-on-surface-variant mt-0.5">
                      {doc.statusFlag} {doc.dueDate ? `· ${doc.dueDate}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {doc.summary && (
                      <button
                        type="button"
                        onClick={() => {
                          setResult(doc.summary as unknown as DocumentAnalysisResult);
                          setTab('analyze');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                      >
                        {lang === 'hi' ? 'विश्लेषण खोलें' : 'Open Analysis'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={deletingId === doc.id}
                      onClick={() => handleDelete(doc.id)}
                      className="p-2 rounded-lg text-outline hover:text-error hover:bg-error-container/30 cursor-pointer disabled:opacity-50"
                      aria-label="Delete saved document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Utility & Tariff Interpretations table (moved from Overview) */}
          <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-outline-variant/30 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-primary" />
                  <span>{t.dashboard.tariffSavedSectionTitle}</span>
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {t.dashboard.tariffSavedSectionSubtitle}
                </p>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/bills')}
                  className="text-xs px-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant/60 hover:bg-surface-container text-primary font-semibold cursor-pointer whitespace-nowrap"
                >
                  {t.dashboard.scanNewBtn}
                </button>
              )}
            </div>

            {savedTariffAnalyses.length === 0 ? (
              <div className="p-6 text-center text-xs text-on-surface-variant bg-surface-container-lowest/40">
                {t.dashboard.emptyAnalysesBody}
              </div>
            ) : (
              <div className="overflow-x-auto bg-surface-container-lowest">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant/30 bg-surface-container text-outline text-xs uppercase tracking-wider">
                      <th className="py-2.5 px-4 font-semibold">{t.dashboard.colDoc}</th>
                      <th className="py-2.5 px-4 font-semibold">{t.dashboard.colAmount}</th>
                      <th className="py-2.5 px-4 font-semibold">{t.dashboard.colFlag}</th>
                      <th className="py-2.5 px-4 font-semibold">{t.dashboard.colDate}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/30">
                    {savedTariffAnalyses.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => onNavigate?.(`/dashboard/bills?id=${encodeURIComponent(item.id)}`)}
                        className="hover:bg-surface-container/40 cursor-pointer"
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-primary">{item.title}</div>
                          <div className="text-xs text-outline">{item.issuer}</div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-primary tabular-nums">
                          {item.amountDisplay || '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-secondary font-medium">
                          {item.statusFlag || '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-on-surface-variant tabular-nums">
                          {item.dueDate || new Date(item.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
