import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  HelpCircle,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { ReadAloudButton, VoiceMicButton } from '../../components/VoiceControls';
import { downloadSchemeChecklistPdf } from '../../utils/pdfExport';
import type { EligibilityEvaluation } from '../../../shared/schemeRules';
import type {
  SchemeEvaluationResultItem,
  SchemeItem,
  SavedSchemeChecklistItem,
  SavedSchemeRecord,
} from '../../types';

interface SchemesPageProps {
  onNavigate: (path: string) => void;
  embeddedInDashboard?: boolean;
}

const CATEGORIES = [
  'All',
  'Energy & Solar',
  'Housing',
  'Skill & Livelihood',
  'Agriculture & Rural',
  'Healthcare',
  'Education',
  'Women & Social Welfare',
] as const;

const INDIAN_STATES = [
  'Karnataka',
  'Maharashtra',
  'Delhi',
  'Tamil Nadu',
  'Uttar Pradesh',
  'Gujarat',
  'Rajasthan',
  'Kerala',
  'Telangana',
  'Andhra Pradesh',
  'West Bengal',
  'Madhya Pradesh',
  'Bihar',
  'Other',
];

const OCCUPATIONS = [
  'Farmer',
  'Artisan / Self-Employed',
  'Student',
  'Unorganized Worker',
  'Salaried / Formal',
  'Unemployed / Homemaker',
];

export function SchemesPage({ onNavigate, embeddedInDashboard = false }: SchemesPageProps) {
  const { lang, t } = useLanguage();
  const { isAuthenticated, authFetch } = useAuth();

  const [viewMode, setViewMode] = useState<'directory' | 'navigator'>('navigator');
  const [schemes, setSchemes] = useState<SchemeItem[]>([]);
  const [savedMap, setSavedMap] = useState<Map<string, SavedSchemeRecord>>(new Map());
  const [category, setCategory] = useState<string>('All');
  const [levelFilter, setLevelFilter] = useState<'All' | 'Central' | 'Karnataka State'>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Questionnaire State (all skippable)
  const [age, setAge] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [occupation, setOccupation] = useState('');
  const [incomeRange, setIncomeRange] = useState('');
  const [education, setEducation] = useState('');
  const [residence, setResidence] = useState('');
  const [gender, setGender] = useState('');
  const [hasRationOrBpl, setHasRationOrBpl] = useState('');

  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evalResults, setEvalResults] = useState<SchemeEvaluationResultItem[] | null>(null);
  const [evalFilter, setEvalFilter] = useState<
    'All' | 'Likely Eligible' | 'More Information Required' | 'Likely Not Eligible'
  >('All');
  const [voiceFillNote, setVoiceFillNote] = useState<string | null>(null);

  // Detail Drawer
  const [detailScheme, setDetailScheme] = useState<{
    scheme: SchemeItem;
    evaluation?: EligibilityEvaluation;
  } | null>(null);
  const [updatingChecklist, setUpdatingChecklist] = useState(false);

  const handleVoiceQuestionnaire = (spoken: string) => {
    const lower = spoken.toLowerCase();
    const updatedFields: string[] = [];

    const ageMatch = lower.match(/\b(\d{1,3})\s*(?:years?|yrs?|year old|वर्ष|साल)?\b/);
    if (ageMatch) {
      const n = Number(ageMatch[1]);
      if (n >= 1 && n <= 120) {
        setAge(String(n));
        updatedFields.push(lang === 'hi' ? `आयु: ${n}` : `Age: ${n}`);
      }
    }

    for (const st of INDIAN_STATES) {
      if (st !== 'Other' && lower.includes(st.toLowerCase())) {
        setState(st);
        updatedFields.push(st);
        break;
      }
    }
    if (!updatedFields.some((f) => INDIAN_STATES.includes(f))) {
      if (lower.includes('कर्नाटक') || lower.includes('bengaluru') || lower.includes('बेंगलुरु')) {
        setState('Karnataka');
        updatedFields.push('Karnataka');
      } else if (lower.includes('महाराष्ट्र')) {
        setState('Maharashtra');
        updatedFields.push('Maharashtra');
      }
    }

    if (lower.includes('farmer') || lower.includes('agriculture') || lower.includes('किसान')) {
      setOccupation('Farmer');
      updatedFields.push('Farmer');
    } else if (lower.includes('student') || lower.includes('छात्र') || lower.includes('विद्यार्थी')) {
      setOccupation('Student');
      updatedFields.push('Student');
    } else if (lower.includes('artisan') || lower.includes('self-employed') || lower.includes('कारीगर')) {
      setOccupation('Artisan / Self-Employed');
      updatedFields.push('Artisan / Self-Employed');
    } else if (lower.includes('worker') || lower.includes('मजदूर') || lower.includes('श्रमिक')) {
      setOccupation('Unorganized Worker');
      updatedFields.push('Unorganized Worker');
    } else if (lower.includes('salaried') || lower.includes('वेतनभोगी')) {
      setOccupation('Salaried / Formal');
      updatedFields.push('Salaried / Formal');
    } else if (lower.includes('homemaker') || lower.includes('unemployed') || lower.includes('गृहिणी')) {
      setOccupation('Unemployed / Homemaker');
      updatedFields.push('Unemployed / Homemaker');
    }

    if (lower.includes('female') || lower.includes('woman') || lower.includes('महिला')) {
      setGender('Female');
      updatedFields.push('Female');
    } else if (lower.includes('male') || lower.includes('man') || lower.includes('पुरुष')) {
      setGender('Male');
      updatedFields.push('Male');
    }

    if (lower.includes('rural') || lower.includes('village') || lower.includes('ग्रामीण') || lower.includes('गाँव')) {
      setResidence('Rural');
      updatedFields.push('Rural');
    } else if (lower.includes('urban') || lower.includes('city') || lower.includes('शहरी')) {
      setResidence('Urban');
      updatedFields.push('Urban');
    }

    if (lower.includes('bpl') || lower.includes('ration') || lower.includes('राशन') || lower.includes('बीपीएल')) {
      setHasRationOrBpl('yes');
      updatedFields.push('BPL/Ration: Yes');
    }

    if (lower.includes('below 1') || lower.includes('under 1') || lower.includes('1 lakh')) {
      setIncomeRange('below_1l');
      updatedFields.push('< ₹1L');
    } else if (lower.includes('2.5') || lower.includes('two lakh')) {
      setIncomeRange('1l_to_2_5l');
      updatedFields.push('₹1L–₹2.5L');
    }

    setVoiceFillNote(
      updatedFields.length > 0
        ? lang === 'hi'
          ? `सुना गया: "${spoken}" → भरा गया: ${updatedFields.join(', ')}`
          : `Heard: "${spoken}" → Populated: ${updatedFields.join(', ')}`
        : lang === 'hi'
        ? `सुना गया: "${spoken}" (उदा. "35 वर्ष महिला किसान कर्नाटक ग्रामीण" बोलें)`
        : `Heard: "${spoken}" (Try e.g. "35 year old female farmer Karnataka rural")`
    );
  };

  const loadSchemes = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (levelFilter !== 'All') params.set('level', levelFilter);
      if (search.trim()) params.set('q', search.trim());
      const res = await fetch(`/api/schemes?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load schemes.');
      setSchemes(data.schemes || []);

      if (isAuthenticated) {
        const dashRes = await authFetch('/api/dashboard');
        if (dashRes.ok) {
          const dashData = await dashRes.json();
          const map = new Map<string, SavedSchemeRecord>();
          for (const rec of (dashData.savedSchemes || []) as SavedSchemeRecord[]) {
            map.set(rec.schemeId, rec);
          }
          setSavedMap(map);
        }
      } else {
        setSavedMap(new Map());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load schemes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchemes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, levelFilter, isAuthenticated]);

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    setEvaluating(true);
    setEvalError(null);
    try {
      const res = await fetch('/api/schemes/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age: age.trim() === '' ? null : Number(age),
          state,
          district: district.trim(),
          occupation,
          incomeRange,
          education,
          residence,
          gender,
          hasRationOrBpl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Eligibility check failed.');
      setEvalResults(data.results || []);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Unable to run eligibility rules.');
    } finally {
      setEvaluating(false);
    }
  };

  const toggleSave = async (schemeId: string, matchStatus = 'Saved') => {
    if (!isAuthenticated) {
      onNavigate(`/auth?next=${encodeURIComponent('/schemes')}`);
      return;
    }
    setSavingId(schemeId);
    try {
      const isSaved = savedMap.has(schemeId);
      const res = await authFetch(
        isSaved ? `/api/saved-schemes/${encodeURIComponent(schemeId)}` : '/api/saved-schemes',
        isSaved
          ? { method: 'DELETE' }
          : { method: 'POST', body: JSON.stringify({ schemeId, matchStatus }) }
      );
      if (res.ok) {
        await loadSchemes();
      }
    } finally {
      setSavingId(null);
    }
  };

  const toggleSchemeChecklist = async (schemeId: string, itemId: string) => {
    const saved = savedMap.get(schemeId);
    if (!saved) return;
    const nextChecklist: SavedSchemeChecklistItem[] = saved.checklist.map((c) =>
      c.id === itemId ? { ...c, completed: !c.completed } : c
    );
    setUpdatingChecklist(true);
    try {
      const res = await authFetch(
        `/api/saved-schemes/${encodeURIComponent(schemeId)}/checklist`,
        {
          method: 'PATCH',
          body: JSON.stringify({ checklist: nextChecklist }),
        }
      );
      if (res.ok) {
        setSavedMap((prev) => {
          const next = new Map(prev);
          const cur = next.get(schemeId);
          if (cur) next.set(schemeId, { ...cur, checklist: nextChecklist });
          return next;
        });
      }
    } finally {
      setUpdatingChecklist(false);
    }
  };

  const renderMatchBadge = (status: EligibilityEvaluation['status']) => {
    if (status === 'Likely Eligible') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border bg-primary/10 text-primary border-primary/25 text-xs font-bold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{lang === 'hi' ? 'संभवतः पात्र' : 'Likely Eligible'}</span>
        </span>
      );
    }
    if (status === 'More Information Required') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border bg-tertiary-fixed/60 text-on-tertiary-fixed-variant border-outline-variant text-xs font-bold">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{lang === 'hi' ? 'अधिक जानकारी आवश्यक' : 'More Information Required'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded border bg-error-container/50 text-on-error-container border-error/30 text-xs font-bold">
        <XCircle className="w-3.5 h-3.5" />
        <span>{lang === 'hi' ? 'संभवतः अपात्र' : 'Likely Not Eligible'}</span>
      </span>
    );
  };

  const filteredEvalResults =
    evalResults?.filter((r) =>
      evalFilter === 'All' ? true : r.evaluation.status === evalFilter
    ) || [];

  return (
    <div
      className={
        embeddedInDashboard
          ? 'space-y-6'
          : 'max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] space-y-8'
      }
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="text-xs font-semibold text-secondary">{t.schemesPage.kicker}</div>
          <h1 className="font-display text-3xl font-bold text-primary">{t.schemesPage.title}</h1>
          <p className="text-base text-on-surface-variant">{t.schemesPage.subtitle}</p>
        </div>

        <div className="inline-flex rounded-lg border border-outline-variant/70 bg-surface-container-low p-1 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('navigator')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md cursor-pointer ${
              viewMode === 'navigator' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'पात्रता जांच (नियम इंजन)' : 'Eligibility Navigator'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('directory')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md cursor-pointer ${
              viewMode === 'directory' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>
              {lang === 'hi'
                ? `सभी योजनाएं (${schemes.length || 16})`
                : `Browse All (${schemes.length || 16})`}
            </span>
          </button>
        </div>
      </div>

      {/* Mandatory Prototype & Approval Disclaimer */}
      <div className="px-4 py-3 rounded-lg bg-tertiary-fixed/35 border border-outline-variant/60 text-xs font-medium text-on-tertiary-fixed-variant">
        {lang === 'hi'
          ? 'प्रोटोटाइप डेटासेट एवं सूचना: पात्रता मिलान आधिकारिक स्वीकृति नहीं है। अंतिम पात्रता का निर्णय संबंधित सरकारी विभाग द्वारा किया जाता है।'
          : 'Prototype Dataset Notice: A rules match is not official approval. Official government authorities decide final eligibility.'}
      </div>

      {/* MODE 1: ELIGIBILITY QUESTIONNAIRE & DETERMINISTIC RULES ENGINE */}
      {viewMode === 'navigator' && (
        <div className="space-y-6">
          <form
            onSubmit={handleEvaluate}
            className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-primary">
                  {lang === 'hi' ? 'नागरिक पात्रता प्रश्नावली' : 'Eligibility Questionnaire'}
                </h2>
                <p className="text-xs text-on-surface-variant">
                  {lang === 'hi'
                    ? 'कोई भी फ़ील्ड वैकल्पिक है — छूटे हुए विवरण होने पर इंजन "अधिक जानकारी आवश्यक" दिखाएगा।'
                    : 'All fields are optional and skippable. Unfilled criteria are handled transparently as More Information Required.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <VoiceMicButton
                  lang={lang}
                  label={lang === 'hi' ? 'बोलकर प्रश्नावली भरें' : 'Voice Fill'}
                  onTranscript={handleVoiceQuestionnaire}
                />
                <button
                  type="button"
                  onClick={() => {
                    setAge('');
                    setState('');
                    setDistrict('');
                    setOccupation('');
                    setIncomeRange('');
                    setEducation('');
                    setResidence('');
                    setGender('');
                    setHasRationOrBpl('');
                    setEvalResults(null);
                    setVoiceFillNote(null);
                  }}
                  className="text-xs font-semibold text-outline hover:text-primary cursor-pointer"
                >
                  {lang === 'hi' ? 'प्रश्नावली साफ़ करें' : 'Reset Form'}
                </button>
              </div>
            </div>

            {voiceFillNote && (
              <div className="px-3 py-2 rounded-lg bg-primary/10 border border-primary/25 text-xs text-primary font-medium">
                {voiceFillNote}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'आयु (वर्ष)' : 'Age (Years)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder={lang === 'hi' ? 'जैसे 28 (वैकल्पिक)' : 'e.g. 28 (optional)'}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'राज्य' : 'State'}
                </label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="">{lang === 'hi' ? '-- छोड़ें / कोई भी --' : '-- Skip / Any --'}</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'जिला (वैकल्पिक)' : 'District (Optional)'}
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder={lang === 'hi' ? 'जैसे बेंगलुरु पूर्व' : 'e.g. Bengaluru East'}
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  />
                  <VoiceMicButton
                    lang={lang}
                    compact
                    onTranscript={(spoken) => setDistrict(spoken)}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'व्यवसाय' : 'Occupation'}
                </label>
                <select
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="">{lang === 'hi' ? '-- छोड़ें --' : '-- Skip --'}</option>
                  {OCCUPATIONS.map((occ) => (
                    <option key={occ} value={occ}>
                      {occ}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'वार्षिक पारिवारिक आय' : 'Annual Household Income'}
                </label>
                <select
                  value={incomeRange}
                  onChange={(e) => setIncomeRange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="">{lang === 'hi' ? '-- छोड़ें --' : '-- Skip --'}</option>
                  <option value="below_1l">{lang === 'hi' ? '₹1 लाख से कम' : 'Below ₹1,00,000'}</option>
                  <option value="1l_to_2_5l">{lang === 'hi' ? '₹1 लाख – ₹2.5 लाख' : '₹1,00,001 – ₹2,50,000'}</option>
                  <option value="2_5l_to_5l">{lang === 'hi' ? '₹2.5 लाख – ₹5 लाख' : '₹2,50,001 – ₹5,00,000'}</option>
                  <option value="5l_to_8l">{lang === 'hi' ? '₹5 लाख – ₹8 लाख' : '₹5,00,001 – ₹8,00,000'}</option>
                  <option value="above_8l">{lang === 'hi' ? '₹8 लाख से अधिक' : 'Above ₹8,00,000'}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'शिक्षा स्तर' : 'Education'}
                </label>
                <select
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="">{lang === 'hi' ? '-- छोड़ें --' : '-- Skip --'}</option>
                  <option value="None">{lang === 'hi' ? 'कोई औपचारिक नहीं' : 'None / Non-Formal'}</option>
                  <option value="Primary">{lang === 'hi' ? 'प्राथमिक' : 'Primary'}</option>
                  <option value="Secondary">{lang === 'hi' ? 'माध्यमिक (10वीं/12वीं)' : 'Secondary (10th/12th)'}</option>
                  <option value="Graduate">{lang === 'hi' ? 'स्नातक या उच्चतर' : 'Graduate or Higher'}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'निवास क्षेत्र' : 'Rural / Urban Residence'}
                </label>
                <select
                  value={residence}
                  onChange={(e) => setResidence(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="">{lang === 'hi' ? '-- छोड़ें --' : '-- Skip --'}</option>
                  <option value="Urban">{lang === 'hi' ? 'शहरी (Urban)' : 'Urban'}</option>
                  <option value="Rural">{lang === 'hi' ? 'ग्रामीण (Rural)' : 'Rural'}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'लिंग (वैकल्पिक)' : 'Gender (Optional)'}
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="">{lang === 'hi' ? '-- छोड़ें --' : '-- Skip --'}</option>
                  <option value="Female">{lang === 'hi' ? 'महिला' : 'Female'}</option>
                  <option value="Male">{lang === 'hi' ? 'पुरुष' : 'Male'}</option>
                  <option value="Other">{lang === 'hi' ? 'अन्य' : 'Other'}</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-primary mb-1">
                  {lang === 'hi' ? 'BPL / राशन कार्ड (वैकल्पिक)' : 'BPL / Ration Card (Optional)'}
                </label>
                <select
                  value={hasRationOrBpl}
                  onChange={(e) => setHasRationOrBpl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="">{lang === 'hi' ? '-- छोड़ें --' : '-- Skip --'}</option>
                  <option value="yes">{lang === 'hi' ? 'हाँ' : 'Yes'}</option>
                  <option value="no">{lang === 'hi' ? 'नहीं' : 'No'}</option>
                </select>
              </div>
            </div>

            {evalError && (
              <div className="p-3 rounded-lg bg-error-container/50 border border-error/30 text-xs text-on-error-container">
                {evalError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-on-surface-variant">
                {lang === 'hi'
                  ? 'पात्रता जांच कोड-आधारित नियम इंजन से की जाती है (AI नहीं)।'
                  : 'Evaluated by deterministic eligibility rules in code (not AI).'}
              </span>
              <button
                type="submit"
                disabled={evaluating}
                className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
              >
                {evaluating && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{lang === 'hi' ? 'योजना पात्रता जांचें' : 'Check Scheme Eligibility'}</span>
              </button>
            </div>
          </form>

          {evalResults && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Likely Eligible', 'More Information Required', 'Likely Not Eligible'] as const).map(
                    (st) => {
                      const count =
                        st === 'All'
                          ? evalResults.length
                          : evalResults.filter((r) => r.evaluation.status === st).length;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setEvalFilter(st)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer tabular-nums ${
                            evalFilter === st
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-low border border-outline-variant/60 text-on-surface-variant'
                          }`}
                        >
                          {st} ({count})
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredEvalResults.map(({ scheme, evaluation }) => {
                  const isSaved = savedMap.has(scheme.id);
                  const matched =
                    lang === 'hi' ? evaluation.matchedConditionsHi : evaluation.matchedConditionsEn;
                  const missing =
                    lang === 'hi' ? evaluation.missingFactsHi : evaluation.missingFactsEn;
                  const failed =
                    lang === 'hi' ? evaluation.failedConditionsHi : evaluation.failedConditionsEn;

                  return (
                    <div
                      key={scheme.id}
                      className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {renderMatchBadge(evaluation.status)}
                          <span className="text-[11px] font-semibold text-outline">
                            {scheme.level} · {t.prototypeBadge}
                          </span>
                        </div>

                        <div>
                          <div className="text-xs text-on-surface-variant">
                            {lang === 'hi' ? scheme.ministryHi : scheme.ministryEn}
                          </div>
                          <h3 className="font-display text-lg font-bold text-primary">
                            {lang === 'hi' ? scheme.titleHi : scheme.titleEn}
                          </h3>
                        </div>

                        <p className="text-xs text-on-surface font-medium">
                          {lang === 'hi' ? scheme.benefitHi : scheme.benefitEn}
                        </p>

                        {/* Rules explanation */}
                        <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/40 space-y-2 text-xs">
                          {matched.length > 0 && (
                            <div>
                              <div className="font-bold text-primary">
                                {lang === 'hi' ? 'पूर्ण शर्तें:' : 'Matched Conditions:'}
                              </div>
                              <ul className="list-disc pl-4 text-on-surface-variant">
                                {matched.map((m, i) => (
                                  <li key={i}>{m}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {missing.length > 0 && (
                            <div>
                              <div className="font-bold text-secondary">
                                {lang === 'hi' ? 'लापता विवरण:' : 'Missing Facts Needed:'}
                              </div>
                              <ul className="list-disc pl-4 text-on-surface-variant">
                                {missing.map((m, i) => (
                                  <li key={i}>{m}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {failed.length > 0 && (
                            <div>
                              <div className="font-bold text-error">
                                {lang === 'hi' ? 'असफल मानदंड:' : 'Failed Conditions:'}
                              </div>
                              <ul className="list-disc pl-4 text-on-surface-variant">
                                {failed.map((m, i) => (
                                  <li key={i}>{m}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-outline-variant/30 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setDetailScheme({ scheme, evaluation })}
                            className="text-xs font-bold text-primary hover:underline cursor-pointer"
                          >
                            {lang === 'hi' ? 'विवरण और दस्तावेज़ चेकलिस्ट →' : 'View Details & Checklist →'}
                          </button>
                          <ReadAloudButton
                            compact
                            lang={lang}
                            text={`${lang === 'hi' ? scheme.titleHi : scheme.titleEn}. ${
                              lang === 'hi' ? scheme.benefitHi : scheme.benefitEn
                            }. ${
                              lang === 'hi' ? scheme.eligibilitySummaryHi : scheme.eligibilitySummaryEn
                            }`}
                          />
                        </div>

                        <button
                          type="button"
                          disabled={savingId === scheme.id}
                          onClick={() => toggleSave(scheme.id, evaluation.status)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            isSaved
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-low border border-outline-variant text-primary'
                          }`}
                        >
                          {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                          <span>
                            {!isAuthenticated
                              ? t.schemesPage.signInToSave
                              : isSaved
                              ? t.schemesPage.savedScheme
                              : t.schemesPage.saveScheme}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODE 2: DIRECTORY */}
      {viewMode === 'directory' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadSchemes();
            }}
            className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
          >
            <div className="relative flex-1 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.schemesPage.searchPlaceholder}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <VoiceMicButton
                lang={lang}
                compact
                onTranscript={(spoken) => setSearch(spoken)}
              />
            </div>
            <select
              value={levelFilter}
              onChange={(e) =>
                setLevelFilter(e.target.value as 'All' | 'Central' | 'Karnataka State')
              }
              className="px-3 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs font-semibold"
            >
              <option value="All">{lang === 'hi' ? 'केंद्र और राज्य दोनों' : 'Central & State'}</option>
              <option value="Central">Central</option>
              <option value="Karnataka State">Karnataka State</option>
            </select>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container cursor-pointer whitespace-nowrap"
            >
              {lang === 'hi' ? 'खोजें' : 'Search'}
            </button>
          </form>

          <div className="flex items-center gap-1.5 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  category === cat
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/50'
                }`}
              >
                {cat === 'All' ? t.schemesPage.allCategory : cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/50 flex items-center justify-center gap-3 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span>{lang === 'hi' ? 'योजनाएं लोड हो रही हैं...' : 'Loading schemes...'}</span>
            </div>
          ) : error ? (
            <div className="p-5 bg-error-container/40 rounded-lg border border-error/30 flex items-center justify-between gap-4 text-sm">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-error" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={loadSchemes}
                className="px-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary cursor-pointer"
              >
                {t.dashboard.retryBtn}
              </button>
            </div>
          ) : schemes.length === 0 ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/50 text-center text-sm text-on-surface-variant">
              {lang === 'hi'
                ? 'आपकी खोज से मेल खाने वाली कोई योजना नहीं मिली।'
                : 'No schemes matched your filters.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {schemes.map((scheme) => {
                const isSaved = savedMap.has(scheme.id);
                const docs = lang === 'hi' ? scheme.documentsRequiredHi : scheme.documentsRequiredEn;
                return (
                  <div
                    key={scheme.id}
                    className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-6 flex flex-col justify-between space-y-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-outline">
                        <span className="font-semibold text-secondary">
                          {scheme.level} · {scheme.category}
                        </span>
                        <span className="tabular-nums">
                          {t.prototypeBadge} · {scheme.lastVerified}
                        </span>
                      </div>

                      <div>
                        <div className="text-xs font-medium text-on-surface-variant">
                          {lang === 'hi' ? scheme.ministryHi : scheme.ministryEn}
                        </div>
                        <h2 className="font-display text-xl font-bold text-primary mt-0.5">
                          {lang === 'hi' ? scheme.titleHi : scheme.titleEn}
                        </h2>
                      </div>

                      <p className="text-sm text-on-surface font-medium leading-relaxed">
                        {lang === 'hi' ? scheme.benefitHi : scheme.benefitEn}
                      </p>

                      <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/40 space-y-2 text-xs">
                        <div>
                          <span className="font-semibold text-primary">
                            {t.schemesPage.eligibilityTitle}:{' '}
                          </span>
                          <span className="text-on-surface-variant">
                            {lang === 'hi' ? scheme.eligibilitySummaryHi : scheme.eligibilitySummaryEn}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-primary">
                            {t.schemesPage.documentsTitle}:{' '}
                          </span>
                          <span className="text-on-surface-variant">{docs.join(' · ')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setDetailScheme({ scheme })}
                          className="text-xs font-bold text-primary hover:underline cursor-pointer"
                        >
                          {lang === 'hi' ? 'चरण व चेकलिस्ट देखें' : 'Steps & Checklist'}
                        </button>
                        <ReadAloudButton
                          compact
                          lang={lang}
                          text={`${lang === 'hi' ? scheme.titleHi : scheme.titleEn}. ${
                            lang === 'hi' ? scheme.benefitHi : scheme.benefitEn
                          }. ${
                            lang === 'hi' ? scheme.eligibilitySummaryHi : scheme.eligibilitySummaryEn
                          }`}
                        />
                        <a
                          href={scheme.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline"
                        >
                          <span>{t.schemesPage.officialLink}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <button
                        type="button"
                        disabled={savingId === scheme.id}
                        onClick={() => toggleSave(scheme.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          isSaved
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low border border-outline-variant text-primary'
                        }`}
                      >
                        {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                        <span>
                          {!isAuthenticated
                            ? t.schemesPage.signInToSave
                            : isSaved
                            ? t.schemesPage.savedScheme
                            : t.schemesPage.saveScheme}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SCHEME DETAIL MODAL WITH INTERACTIVE CHECKLIST */}
      {detailScheme && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-container-lowest rounded-xl border border-outline-variant max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-secondary">
                  {detailScheme.scheme.level} · {t.prototypeBadge} ·{' '}
                  {lang === 'hi' ? detailScheme.scheme.ministryHi : detailScheme.scheme.ministryEn}
                </div>
                <h2 className="font-display text-xl font-bold text-primary mt-0.5">
                  {lang === 'hi' ? detailScheme.scheme.titleHi : detailScheme.scheme.titleEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailScheme(null)}
                className="p-1.5 rounded-lg hover:bg-surface-container text-outline cursor-pointer"
                aria-label="Close detail"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailScheme.evaluation && <div>{renderMatchBadge(detailScheme.evaluation.status)}</div>}

            <p className="text-sm text-on-surface leading-relaxed">
              {lang === 'hi' ? detailScheme.scheme.benefitHi : detailScheme.scheme.benefitEn}
            </p>

            <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs space-y-1.5">
              <div className="font-bold text-primary">{t.schemesPage.eligibilityTitle}</div>
              <p className="text-on-surface-variant">
                {lang === 'hi'
                  ? detailScheme.scheme.eligibilitySummaryHi
                  : detailScheme.scheme.eligibilitySummaryEn}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-primary">
                {lang === 'hi' ? 'आवेदन चरण' : 'Application Steps'}
              </div>
              <ol className="list-decimal pl-5 space-y-1 text-xs text-on-surface-variant">
                {(lang === 'hi'
                  ? detailScheme.scheme.applicationStepsHi
                  : detailScheme.scheme.applicationStepsEn
                ).map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            {/* Preparation Checklist */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-primary">
                  {lang === 'hi' ? 'दस्तावेज़ तैयारी चेकलिस्ट' : 'Document Preparation Checklist'}
                </span>
                {!savedMap.has(detailScheme.scheme.id) && (
                  <span className="text-[11px] text-outline">
                    {lang === 'hi'
                      ? 'प्रगति सहेजने के लिए योजना सहेजें'
                      : 'Save scheme to persist checklist progress'}
                  </span>
                )}
              </div>

              {savedMap.has(detailScheme.scheme.id) ? (
                <div className="space-y-1.5">
                  {savedMap.get(detailScheme.scheme.id)!.checklist.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-center gap-2.5 p-2.5 rounded bg-surface-container-low border border-outline-variant/40 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={item.completed}
                        disabled={updatingChecklist}
                        onChange={() => toggleSchemeChecklist(detailScheme.scheme.id, item.id)}
                        className="rounded border-outline-variant text-primary focus:ring-primary"
                      />
                      <span className={item.completed ? 'line-through text-outline' : 'text-on-surface'}>
                        {lang === 'hi' ? item.labelHi : item.labelEn}
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <ul className="list-disc pl-5 text-xs text-on-surface-variant space-y-1">
                  {(lang === 'hi'
                    ? detailScheme.scheme.documentsRequiredHi
                    : detailScheme.scheme.documentsRequiredEn
                  ).map((doc, idx) => (
                    <li key={idx}>{doc}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-4 border-t border-outline-variant/40 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                <a
                  href={detailScheme.scheme.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                >
                  <span>{t.schemesPage.officialLink}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                <ReadAloudButton
                  lang={lang}
                  text={`${
                    lang === 'hi' ? detailScheme.scheme.titleHi : detailScheme.scheme.titleEn
                  }. ${
                    lang === 'hi' ? detailScheme.scheme.benefitHi : detailScheme.scheme.benefitEn
                  }. ${
                    lang === 'hi'
                      ? detailScheme.scheme.eligibilitySummaryHi
                      : detailScheme.scheme.eligibilitySummaryEn
                  }. ${(lang === 'hi'
                    ? detailScheme.scheme.applicationStepsHi
                    : detailScheme.scheme.applicationStepsEn
                  ).join('. ')}`}
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    downloadSchemeChecklistPdf({
                      scheme: detailScheme.scheme,
                      evaluation: detailScheme.evaluation,
                      savedChecklist: savedMap.get(detailScheme.scheme.id)?.checklist,
                      lang,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  disabled={savingId === detailScheme.scheme.id}
                  onClick={() =>
                    toggleSave(
                      detailScheme.scheme.id,
                      detailScheme.evaluation?.status || 'Saved'
                    )
                  }
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    savedMap.has(detailScheme.scheme.id)
                      ? 'bg-primary text-on-primary'
                      : 'bg-secondary text-on-secondary'
                  }`}
                >
                  {savedMap.has(detailScheme.scheme.id) ? (
                    <BookmarkCheck className="w-4 h-4" />
                  ) : (
                    <Bookmark className="w-4 h-4" />
                  )}
                  <span>
                    {!isAuthenticated
                      ? t.schemesPage.signInToSave
                      : savedMap.has(detailScheme.scheme.id)
                      ? t.schemesPage.savedScheme
                      : t.schemesPage.saveScheme}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
