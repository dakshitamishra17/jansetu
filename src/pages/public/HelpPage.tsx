import React, { useEffect, useState } from 'react';
import { AlertCircle, Loader2, Phone, Shield } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import type { HelplineItem } from '../../types';

interface HelpPageProps {
  embeddedInDashboard?: boolean;
}

export function HelpPage({ embeddedInDashboard = false }: HelpPageProps) {
  const { lang, t } = useLanguage();
  const [helplines, setHelplines] = useState<HelplineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHelplines = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/helplines');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load helplines.');
      setHelplines(data.helplines || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load helplines.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHelplines();
  }, []);

  return (
    <div
      className={
        embeddedInDashboard
          ? 'space-y-8'
          : 'max-w-[1100px] mx-auto px-4 sm:px-6 pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] space-y-8'
      }
    >
      <div className="space-y-2 max-w-3xl">
        <div className="text-xs font-semibold text-secondary">{t.helpPage.kicker}</div>
        <h1 className="font-display text-3xl font-bold text-primary">{t.helpPage.title}</h1>
        <p className="text-base text-on-surface-variant">{t.helpPage.subtitle}</p>
      </div>

      {/* Helplines Directory */}
      <section className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 overflow-hidden">
        <div className="px-5 py-4 bg-surface-container-low border-b border-outline-variant/40 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
            <Phone className="w-4 h-4 text-primary" />
            <span>{t.helpPage.helplinesTitle}</span>
          </div>
          <span className="text-xs font-semibold text-outline">{t.prototypeBadge}</span>
        </div>

        {loading && (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span>{lang === 'hi' ? 'लोड हो रहा है...' : 'Loading helplines...'}</span>
          </div>
        )}

        {!loading && error && (
          <div className="p-5 flex items-center justify-between gap-4 text-sm text-on-error-container bg-error-container/30">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-error" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadHelplines}
              className="px-3 py-1 rounded border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-primary cursor-pointer"
            >
              {t.dashboard.retryBtn}
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-outline-variant/40 bg-surface-container text-xs font-semibold uppercase tracking-wider text-outline">
                  <th className="py-3 px-5">{t.helpPage.colDept}</th>
                  <th className="py-3 px-5">{t.helpPage.colService}</th>
                  <th className="py-3 px-5">{t.helpPage.colNumber}</th>
                  <th className="py-3 px-5">{t.helpPage.colHours}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/30">
                {helplines.map((h) => (
                  <tr key={h.id} className="hover:bg-surface-container-low/50">
                    <td className="py-3.5 px-5 font-semibold text-primary">
                      {lang === 'hi' ? h.departmentHi : h.departmentEn}
                    </td>
                    <td className="py-3.5 px-5 text-on-surface-variant">
                      {lang === 'hi' ? h.serviceHi : h.serviceEn}
                    </td>
                    <td className="py-3.5 px-5 font-mono font-bold text-secondary tabular-nums whitespace-nowrap">
                      {h.number}
                    </td>
                    <td className="py-3.5 px-5 text-xs text-on-surface-variant">
                      {lang === 'hi' ? h.hoursHi : h.hoursEn}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Troubleshooting & Privacy */}
      <section className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-6 space-y-4">
        <div className="flex items-center gap-2 font-display text-lg font-bold text-primary">
          <Shield className="w-5 h-5 text-primary" />
          <span>{t.helpPage.troubleTitle}</span>
        </div>
        <div className="divide-y divide-outline-variant/30">
          {t.helpPage.troubleItems.map((item) => (
            <div key={item.issue} className="py-3.5 first:pt-0 last:pb-0">
              <div className="font-semibold text-sm text-primary">{item.issue}</div>
              <div className="text-sm text-on-surface-variant mt-0.5">{item.action}</div>
            </div>
          ))}
        </div>
      </section>

      {embeddedInDashboard && (
        <section className="bg-surface-container-low rounded-lg border border-outline-variant/50 p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-primary">
              {t.dashboard.helpdeskTitle}
            </h2>
            <span className="text-xs font-semibold text-secondary">{t.prototypeBadge}</span>
          </div>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            {t.dashboard.helpdeskBody}
          </p>
        </section>
      )}
    </div>
  );
}
