import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  Bookmark,
  ExternalLink,
  FileText,
  HelpCircle,
  LayoutGrid,
  Loader2,
  Phone,
  Radar,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { VoiceMicButton } from '../../components/VoiceControls';
import { StateCityPicker } from '../../components/StateCityPicker';
import { STATUS_LABELS } from '../../i18n/translations';
import type { ComplaintRecord, HelplineItem, SchemeItem } from '../../types';

interface SearchPageProps {
  complaints: ComplaintRecord[];
  complaintsLoading?: boolean;
  initialQuery?: string;
  onNavigate: (path: string) => void;
}

export function SearchPage({
  complaints,
  complaintsLoading = false,
  initialQuery = '',
  onNavigate,
}: SearchPageProps) {
  const { lang, t } = useLanguage();
  const { user, updateLocation } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState(initialQuery);
  const [selectedState, setSelectedState] = useState<string | null>(user?.state ?? null);
  const [selectedCity, setSelectedCity] = useState<string>(user?.city ?? '');
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [schemes, setSchemes] = useState<SchemeItem[]>([]);
  const [helplines, setHelplines] = useState<HelplineItem[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedState(user?.state ?? null);
    setSelectedCity(user?.city ?? '');
  }, [user?.state, user?.city]);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  // Auto-focus search input on mount + support Ctrl+K
  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    setDirectoryError(null);
    try {
      const [schemesRes, helplinesRes] = await Promise.all([
        fetch('/api/schemes'),
        fetch('/api/helplines'),
      ]);
      const schemesData = await schemesRes.json();
      const helplinesData = await helplinesRes.json();
      if (!schemesRes.ok) {
        throw new Error(schemesData.error || 'Failed to load schemes.');
      }
      if (!helplinesRes.ok) {
        throw new Error(helplinesData.error || 'Failed to load helplines.');
      }
      setSchemes(schemesData.schemes || []);
      setHelplines(helplinesData.helplines || []);
    } catch (err) {
      setDirectoryError(
        err instanceof Error ? err.message : 'Unable to load schemes and helplines.'
      );
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const handleSelectLocation = async (nextState: string | null, nextCity: string) => {
    setSelectedState(nextState);
    setSelectedCity(nextCity);
    setSavingLocation(true);
    setLocationError(null);
    try {
      const updated = await updateLocation(nextState, nextCity || null);
      setSelectedState(updated.state ?? null);
      setSelectedCity(updated.city ?? '');
    } catch (err) {
      setLocationError(err instanceof Error ? err.message : 'Unable to save location.');
    } finally {
      setSavingLocation(false);
    }
  };

  const dashboardPages = useMemo(
    () => [
      { path: '/dashboard', label: t.dashboard.navItems.overview, icon: LayoutGrid },
      { path: '/dashboard/complaints', label: t.dashboard.navItems.complaints, icon: AlertTriangle },
      { path: '/dashboard/track', label: t.dashboard.navItems.track, icon: Radar },
      { path: '/dashboard/bills', label: t.dashboard.navItems.bills, icon: Receipt },
      { path: '/dashboard/documents', label: t.dashboard.navItems.documents, icon: FileText },
      { path: '/dashboard/schemes', label: t.dashboard.navItems.schemes, icon: ShieldCheck },
      { path: '/dashboard/saved', label: t.dashboard.navItems.saved, icon: Bookmark },
      { path: '/dashboard/notifications', label: t.dashboard.navItems.notifications, icon: Bell },
      { path: '/dashboard/help', label: t.dashboard.navItems.help, icon: HelpCircle },
      { path: '/dashboard/settings', label: t.dashboard.navItems.settings, icon: Settings },
    ],
    [t]
  );

  const q = query.trim().toLowerCase();

  // Check if selected state has any state-specific schemes in dataset
  const stateSpecificSchemesCount = useMemo(() => {
    if (!selectedState) return 0;
    const stateLower = selectedState.toLowerCase();
    return schemes.filter(
      (s) =>
        Array.isArray(s.rules?.states) &&
        s.rules.states.some((st) => st.toLowerCase() === stateLower)
    ).length;
  }, [schemes, selectedState]);

  // 1. Dashboard Pages matches
  const matchingPages = useMemo(() => {
    if (!q) return dashboardPages;
    return dashboardPages.filter(
      (p) => p.label.toLowerCase().includes(q) || p.path.toLowerCase().includes(q)
    );
  }, [dashboardPages, q]);

  // 2. Schemes matches (filtered by selected state ONLY where scheme has rules.states)
  const matchingSchemes = useMemo(() => {
    return schemes.filter((s) => {
      if (selectedState && Array.isArray(s.rules?.states) && s.rules.states.length > 0) {
        const matchesState = s.rules.states.some(
          (st) => st.toLowerCase() === selectedState.toLowerCase()
        );
        if (!matchesState) return false;
      }
      if (!q) return true;
      const haystack = [
        s.titleEn,
        s.titleHi,
        s.ministryEn,
        s.ministryHi,
        s.category,
        s.benefitEn,
        s.benefitHi,
        s.eligibilitySummaryEn,
        s.eligibilitySummaryHi,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [schemes, selectedState, q]);

  // 3. Helplines matches (HELPLINES_DATASET has no state field, so keep general/national helplines visible)
  const matchingHelplines = useMemo(() => {
    if (!q) return helplines;
    return helplines.filter((h) => {
      const haystack = [
        h.departmentEn,
        h.departmentHi,
        h.serviceEn,
        h.serviceHi,
        h.number,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [helplines, q]);

  // 4. User's own complaints matches (matching title or referenceNo)
  const matchingComplaints = useMemo(() => {
    if (!q) return complaints.slice(0, 6);
    return complaints.filter(
      (c) =>
        c.title.toLowerCase().includes(q) || c.referenceNo.toLowerCase().includes(q)
    );
  }, [complaints, q]);

  const totalMatches =
    matchingPages.length +
    matchingSchemes.length +
    matchingHelplines.length +
    matchingComplaints.length;

  return (
    <div className="space-y-6 max-w-[1100px]">
      {/* Page Title & Search Box */}
      <section className="bg-surface-container-low rounded-lg border border-outline-variant/50 p-5 sm:p-6 space-y-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary">{t.searchPage.title}</h1>
          <p className="text-sm text-on-surface-variant mt-0.5">{t.searchPage.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPage.placeholder}
              aria-label={t.searchPage.title}
              className="w-full pl-10 pr-20 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/80 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label={t.searchPage.clearBtn}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container text-[11px] font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>{t.searchPage.clearBtn}</span>
              </button>
            )}
          </div>
          <VoiceMicButton
            lang={lang}
            onTranscript={(spoken) => {
              setQuery(spoken);
              inputRef.current?.focus();
            }}
          />
        </div>

        {/* Suggested Search Chips when search box is empty */}
        {!q && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-outline mr-1">
              <Sparkles className="w-3.5 h-3.5 text-secondary" />
              <span>{t.searchPage.suggestedLabel}:</span>
            </span>
            {t.searchPage.suggestedChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setQuery(chip);
                  inputRef.current?.focus();
                }}
                className="px-3 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/70 hover:border-primary text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* "Your state" Section with DigiLocker-style State/UT & City Picker */}
      <section className="bg-surface-container-low rounded-lg border border-outline-variant/50 p-5 space-y-3">
        <div>
          <h2 className="font-display text-base font-bold text-primary">
            {t.searchPage.yourStateTitle}
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {t.searchPage.yourStateSubtitle}
          </p>
        </div>

        <StateCityPicker
          selectedState={selectedState}
          selectedCity={selectedCity}
          onSelectLocation={handleSelectLocation}
          saving={savingLocation}
          error={locationError}
          defaultOpen={!selectedState}
        />
      </section>

      {/* Loading / Error State for Schemes & Helplines */}
      {loadingDirectory && (
        <div className="p-8 rounded-lg bg-surface-container-low border border-outline-variant/40 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>{t.searchPage.loadingText}</span>
        </div>
      )}

      {!loadingDirectory && directoryError && (
        <div className="p-5 rounded-lg bg-error-container/40 border border-error/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5 text-sm text-on-error-container">
            <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">{t.searchPage.errorTitle}</div>
              <div className="text-xs mt-0.5">{directoryError}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={loadDirectory}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.searchPage.retryBtn}</span>
          </button>
        </div>
      )}

      {/* Empty "No results" State when query is non-empty and 0 matches across all groups */}
      {!loadingDirectory && !directoryError && q && totalMatches === 0 && (
        <div className="p-10 rounded-lg bg-surface-container-low border border-outline-variant/40 text-center space-y-2">
          <Search className="w-8 h-8 text-outline mx-auto" />
          <h2 className="font-display text-base font-bold text-primary">
            {t.searchPage.noResultsTitle}
          </h2>
          <p className="text-sm text-on-surface-variant">{t.searchPage.noResultsBody}</p>
        </div>
      )}

      {/* GROUPED RESULTS */}
      {!loadingDirectory && !directoryError && (totalMatches > 0 || !q) && (
        <div className="space-y-6">
          {/* Group 1: Dashboard Pages */}
          {matchingPages.length > 0 && (
            <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
              <div className="px-4 py-3 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-primary">
                  {t.searchPage.groupPages}
                </h2>
                <span className="px-2 py-0.5 rounded bg-surface-container-lowest text-xs font-bold text-primary tabular-nums">
                  {matchingPages.length}
                </span>
              </div>
              <div className="p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {matchingPages.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => onNavigate(item.path)}
                      className="flex items-center justify-between gap-2.5 p-3 rounded-lg bg-surface-container-lowest border border-outline-variant/60 hover:border-primary text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-xs font-semibold text-primary truncate">
                          {item.label}
                        </span>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-outline shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Group 2: Government Schemes */}
          {(matchingSchemes.length > 0 || selectedState) && (
            <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
              <div className="px-4 py-3 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-primary">
                  {t.searchPage.groupSchemes}
                </h2>
                <span className="px-2 py-0.5 rounded bg-surface-container-lowest text-xs font-bold text-primary tabular-nums">
                  {matchingSchemes.length}
                </span>
              </div>

              {selectedState && stateSpecificSchemesCount === 0 && (
                <div className="px-4 py-3 bg-tertiary-fixed/30 border-b border-outline-variant/40 text-xs text-on-tertiary-fixed-variant">
                  <span className="font-bold">{t.searchPage.comingSoonStateTitle}: </span>
                  <span>
                    {t.searchPage.comingSoonSchemesNote.replace('{state}', selectedState)}
                  </span>
                </div>
              )}

              {matchingSchemes.length > 0 && (
                <div className="divide-y divide-outline-variant/30 bg-surface-container-lowest">
                  {matchingSchemes.map((s) => {
                    const hasStates = Array.isArray(s.rules?.states) && s.rules.states.length > 0;
                    return (
                      <div
                        key={s.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-container-low/50"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap text-[11px]">
                            <span className="px-2 py-0.5 rounded bg-surface-container font-semibold text-primary">
                              {hasStates
                                ? `${t.searchPage.stateBadge} (${s.rules.states!.join(', ')})`
                                : t.searchPage.allIndiaBadge}
                            </span>
                            <span className="text-outline font-medium">{s.category}</span>
                            <span className="text-on-surface-variant truncate">
                              {lang === 'hi' ? s.ministryHi : s.ministryEn}
                            </span>
                          </div>
                          <h3 className="font-display text-sm font-bold text-primary">
                            {lang === 'hi' ? s.titleHi : s.titleEn}
                          </h3>
                          <p className="text-xs text-on-surface-variant line-clamp-2">
                            {lang === 'hi' ? s.benefitHi : s.benefitEn}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onNavigate('/dashboard/schemes')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-outline-variant/70 hover:border-primary text-xs font-semibold text-primary bg-surface-container-low cursor-pointer"
                          >
                            <span>{t.dashboard.viewBtn}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          {s.officialUrl && (
                            <a
                              href={s.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={t.schemesPage.officialLink}
                              className="p-1.5 rounded-lg border border-outline-variant/60 text-on-surface-variant hover:text-primary"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Group 3: Helplines */}
          {(matchingHelplines.length > 0 || selectedState) && (
            <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
              <div className="px-4 py-3 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-primary">
                  {t.searchPage.groupHelplines}
                </h2>
                <span className="px-2 py-0.5 rounded bg-surface-container-lowest text-xs font-bold text-primary tabular-nums">
                  {matchingHelplines.length}
                </span>
              </div>

              {selectedState && (
                <div className="px-4 py-3 bg-tertiary-fixed/30 border-b border-outline-variant/40 text-xs text-on-tertiary-fixed-variant">
                  <span className="font-bold">{t.searchPage.comingSoonStateTitle}: </span>
                  <span>
                    {t.searchPage.comingSoonHelplinesNote.replace('{state}', selectedState)}
                  </span>
                </div>
              )}

              {matchingHelplines.length > 0 && (
                <div className="divide-y divide-outline-variant/30 bg-surface-container-lowest">
                  {matchingHelplines.map((h) => (
                    <div
                      key={h.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 text-xs font-bold text-primary">
                          <Phone className="w-3.5 h-3.5 text-secondary shrink-0" />
                          <span>{lang === 'hi' ? h.departmentHi : h.departmentEn}</span>
                        </div>
                        <p className="text-xs text-on-surface-variant">
                          {lang === 'hi' ? h.serviceHi : h.serviceEn}
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="font-mono text-sm font-bold text-secondary tabular-nums">
                          {h.number}
                        </div>
                        <div className="text-[11px] text-outline">
                          {lang === 'hi' ? h.hoursHi : h.hoursEn}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Group 4: Your Complaints */}
          {(matchingComplaints.length > 0 || complaintsLoading) && (
            <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
              <div className="px-4 py-3 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-primary">
                  {t.searchPage.groupComplaints}
                </h2>
                <span className="px-2 py-0.5 rounded bg-surface-container-lowest text-xs font-bold text-primary tabular-nums">
                  {matchingComplaints.length}
                </span>
              </div>

              {complaintsLoading ? (
                <div className="p-4 text-xs text-on-surface-variant flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  <span>{t.dashboard.loadingText}</span>
                </div>
              ) : (
                <div className="divide-y divide-outline-variant/30 bg-surface-container-lowest">
                  {matchingComplaints.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        onNavigate(`/dashboard/complaints?id=${encodeURIComponent(c.id)}`)
                      }
                      className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/50 cursor-pointer"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-primary">
                            #{c.referenceNo}
                          </span>
                          <span className="text-secondary font-semibold">
                            {STATUS_LABELS[c.status]?.[lang] ?? c.status}
                          </span>
                          <span className="text-outline">{c.department}</span>
                        </div>
                        <div className="font-display text-sm font-bold text-primary truncate">
                          {c.title}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-outline shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
