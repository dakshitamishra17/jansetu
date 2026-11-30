import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Loader2, Search } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { STATUS_LABELS } from '../../i18n/translations';
import type { TrackComplaintResult } from '../../types';

interface TrackPageProps {
  embeddedInDashboard?: boolean;
}

export function TrackPage({ embeddedInDashboard = false }: TrackPageProps) {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackComplaintResult | null>(null);

  const performLookup = async (refToSearch: string) => {
    const cleaned = refToSearch.trim().replace(/^#/, '');
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`/api/complaints/track/${encodeURIComponent(cleaned)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Record not found.');
      } else {
        setResult(data);
      }
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(query);
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div
      className={
        embeddedInDashboard
          ? 'space-y-8'
          : 'max-w-[1000px] mx-auto px-4 sm:px-6 pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] space-y-8'
      }
    >
      <div className="space-y-2">
        <div className="text-xs font-semibold text-secondary">{t.trackPage.kicker}</div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-primary">{t.trackPage.title}</h1>
        <p className="text-base text-on-surface-variant">{t.trackPage.subtitle}</p>
      </div>

      {/* Search Bar */}
      <form
        onSubmit={handleSubmit}
        className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.trackPage.placeholder}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.trackPage.submit}
          </button>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-4 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setQuery('JS-2026-0001');
                performLookup('JS-2026-0001');
              }}
              className="text-secondary font-semibold hover:underline cursor-pointer"
            >
              {lang === 'hi'
                ? 'प्रोटोटाइप नमूना: #JS-2026-0001'
                : 'Try Prototype Sample: #JS-2026-0001'}
            </button>
            <button
              type="button"
              onClick={() => {
                setQuery('KA-BLR-2024-8821');
                performLookup('KA-BLR-2024-8821');
              }}
              className="text-primary font-semibold hover:underline cursor-pointer"
            >
              {t.trackPage.tryPrototype}
            </button>
          </div>
          <span className="text-outline">{t.prototypeBadge}</span>
        </div>
      </form>

      {/* Loading State */}
      {loading && (
        <div className="bg-surface-container-low rounded-lg border border-outline-variant/50 p-8 flex items-center justify-center gap-3 text-sm text-on-surface-variant">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
          <span>{t.trackPage.loading}</span>
        </div>
      )}

      {/* Error / Not Found State */}
      {!loading && error && (
        <div className="bg-error-container/40 rounded-lg border border-error/30 p-5 flex items-start gap-3 text-on-error-container">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-error" />
          <div className="text-sm font-medium">{error}</div>
        </div>
      )}

      {/* Empty Initial State */}
      {!loading && !error && !result && (
        <div className="bg-surface-container-low rounded-lg border border-outline-variant/50 p-8 text-center text-sm text-on-surface-variant">
          {t.trackPage.emptyHint}
        </div>
      )}

      {/* Result Card */}
      {!loading && result && (
        <div className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 overflow-hidden">
          {result.isPrototype && (
            <div className="px-5 py-2.5 bg-tertiary-fixed/40 border-b border-outline-variant/40 text-xs font-semibold text-on-tertiary-fixed-variant">
              {t.prototypeBadge}: {t.trackPage.protoBanner}
            </div>
          )}

          <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-3 text-xs text-outline">
                  <span className="font-mono font-semibold text-primary">#{result.referenceNo}</span>
                  <span aria-hidden="true">·</span>
                  <span>{STATUS_LABELS[result.status]?.[lang] ?? result.status}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-primary">{result.title}</h2>
              </div>
              <div className="text-sm font-semibold text-secondary whitespace-nowrap">
                {STATUS_LABELS[result.status]?.[lang] ?? result.status}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-lg bg-surface-container-low border border-outline-variant/40 text-sm">
              <div>
                <div className="text-xs text-outline">{t.trackPage.department}</div>
                <div className="font-semibold text-primary mt-0.5">{result.department}</div>
              </div>
              <div>
                <div className="text-xs text-outline">{t.trackPage.category}</div>
                <div className="font-semibold text-primary mt-0.5">{result.category}</div>
              </div>
              <div>
                <div className="text-xs text-outline">{t.trackPage.generalArea}</div>
                <div className="font-semibold text-primary mt-0.5">{result.generalArea}</div>
              </div>
              <div>
                <div className="text-xs text-outline">{t.trackPage.lastUpdated}</div>
                <div className="font-semibold text-primary mt-0.5 tabular-nums">{formatDate(result.updatedAt)}</div>
              </div>
            </div>

            {result.resolutionNotes && (
              <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 text-sm space-y-1">
                <div className="text-xs font-semibold text-primary">
                  {lang === 'hi' ? 'सार्वजनिक समाधान टिप्पणी' : 'Public Resolution Notes'}
                </div>
                <p className="text-on-surface-variant">{result.resolutionNotes}</p>
              </div>
            )}

            {/* Timeline */}
            <div className="space-y-4">
              <h3 className="font-display text-base font-bold text-primary">{t.trackPage.timelineTitle}</h3>
              <div className="space-y-4 border-t border-outline-variant/30 pt-4">
                {result.timeline.map((evt, idx) => {
                  const isLatest = idx === result.timeline.length - 1;
                  return (
                    <div key={evt.id} className="flex items-start gap-3">
                      {isLatest ? (
                        <Clock className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-primary">
                            {STATUS_LABELS[evt.status]?.[lang] ?? evt.status}
                          </span>
                          <span className="text-xs text-outline tabular-nums">{formatDate(evt.createdAt)}</span>
                        </div>
                        {evt.note && (
                          <p className="text-sm text-on-surface-variant mt-0.5">{evt.note}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
