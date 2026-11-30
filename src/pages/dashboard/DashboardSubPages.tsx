import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  Bookmark,
  Check,
  CheckCheck,
  Download,
  ExternalLink,
  FileText,
  Receipt,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { downloadSchemeChecklistPdf } from '../../utils/pdfExport';
import type { DashboardResponse } from '../../types';

export function SavedResultsView({
  data,
  loading,
  onRefresh,
  onNavigate,
}: {
  data: DashboardResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (path: string) => void;
}) {
  const { lang, t } = useLanguage();
  const { authFetch } = useAuth();
  const isOnline = useOnlineStatus();
  const [filter, setFilter] = useState<'all' | 'schemes' | 'bills' | 'documents'>('all');

  const removeScheme = async (schemeId: string) => {
    if (!isOnline) return;
    const res = await authFetch(`/api/saved-schemes/${encodeURIComponent(schemeId)}`, {
      method: 'DELETE',
    });
    if (res.ok) onRefresh();
  };

  const removeAnalysis = async (id: string) => {
    if (!isOnline) return;
    const res = await authFetch(`/api/analyses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) onRefresh();
  };

  if (loading) {
    return (
      <div className="p-8 text-sm text-on-surface-variant bg-surface-container-low rounded-lg border border-outline-variant/40">
        {t.dashboard.loadingText}
      </div>
    );
  }

  const savedSchemes = data?.savedSchemes ?? [];
  const savedAnalyses = data?.savedAnalyses ?? [];
  const billAnalyses = savedAnalyses.filter((a) => a.kind === 'bill' || a.kind === 'comparison');
  const docAnalyses = savedAnalyses.filter((a) => a.kind === 'document');

  return (
    <div className="space-y-6">
      {!isOnline && (
        <div className="p-3.5 rounded-lg bg-secondary/10 border border-secondary/30 text-xs font-semibold text-secondary">
          {t.offline.readOnlyHint}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary">
            {t.dashboard.navItems.saved}
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            {lang === 'hi'
              ? 'आपके खाते में सहेजी गई योजनाएं, बिल विश्लेषण, तुलनाएं और दस्तावेज़।'
              : 'All saved schemes, interpreted bills, comparisons, and official document breakdowns in your account.'}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-outline-variant/70 bg-surface-container-low p-1 text-xs font-semibold">
          {(
            [
              ['all', lang === 'hi' ? 'सभी' : 'All'],
              ['schemes', `${lang === 'hi' ? 'योजनाएं' : 'Schemes'} (${savedSchemes.length})`],
              ['bills', `${lang === 'hi' ? 'बिल' : 'Bills'} (${billAnalyses.length})`],
              ['documents', `${lang === 'hi' ? 'दस्तावेज़' : 'Documents'} (${docAnalyses.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 rounded-md cursor-pointer ${
                filter === key ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Schemes */}
      {(filter === 'all' || filter === 'schemes') && (
        <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
          <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
              <Bookmark className="w-4 h-4" />
              <span>{t.dashboard.savedSchemesTitle}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/schemes')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              {t.dashboard.browseSchemesBtn}
            </button>
          </div>

          {savedSchemes.length === 0 ? (
            <div className="p-8 text-center text-sm text-on-surface-variant">
              {t.dashboard.emptySchemesBody}
            </div>
          ) : (
            <div className="divide-y divide-outline-variant/30">
              {savedSchemes.map((item) => (
                <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded bg-surface-container font-semibold text-primary">
                        {item.matchStatus}
                      </span>
                      {item.scheme && (
                        <span className="text-outline">
                          {lang === 'hi' ? item.scheme.ministryHi : item.scheme.ministryEn}
                        </span>
                      )}
                    </div>
                    <div className="font-display font-bold text-primary text-sm">
                      {item.scheme
                        ? lang === 'hi'
                          ? item.scheme.titleHi
                          : item.scheme.titleEn
                        : item.schemeId}
                    </div>
                    {item.scheme && (
                      <p className="text-xs text-on-surface-variant">
                        {lang === 'hi' ? item.scheme.benefitHi : item.scheme.benefitEn}
                      </p>
                    )}
                    <div className="flex items-center gap-3 pt-1 text-xs flex-wrap">
                      <button
                        type="button"
                        onClick={() => onNavigate('/dashboard/schemes')}
                        className="font-semibold text-primary hover:underline cursor-pointer"
                      >
                        {lang === 'hi' ? 'चेकलिस्ट खोलें' : 'Open Checklist'}
                      </button>
                      {item.scheme && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadSchemeChecklistPdf({
                              scheme: item.scheme!,
                              savedChecklist: item.checklist,
                              lang,
                            })
                          }
                          className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Download PDF'}</span>
                        </button>
                      )}
                      {item.scheme && (
                        <a
                          href={item.scheme.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-secondary hover:underline"
                        >
                          <span>{t.schemesPage.officialLink}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!isOnline}
                    onClick={() => removeScheme(item.schemeId)}
                    aria-label="Remove saved scheme"
                    className="p-1.5 rounded text-outline hover:text-error hover:bg-surface-container cursor-pointer shrink-0 disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Saved Bills & Comparisons */}
      {(filter === 'all' || filter === 'bills') && (
        <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
          <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
              <Receipt className="w-4 h-4" />
              <span>{lang === 'hi' ? 'सहेजे गए बिल और तुलनाएं' : 'Saved Bills & Comparisons'}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/bills')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              {t.dashboard.scanNewBtn}
            </button>
          </div>
          {billAnalyses.length === 0 ? (
            <div className="p-8 text-center text-sm text-on-surface-variant">
              {t.dashboard.emptyAnalysesTitle}
            </div>
          ) : (
            <div className="divide-y divide-outline-variant/30">
              {billAnalyses.map((a) => (
                <div key={a.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold text-primary truncate">{a.title}</div>
                    <div className="text-xs text-outline">
                      {a.issuer} {a.statusFlag ? `· ${a.statusFlag}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-semibold text-primary tabular-nums">{a.amountDisplay}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/dashboard/bills?id=${encodeURIComponent(a.id)}`)}
                      className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-primary cursor-pointer"
                    >
                      {lang === 'hi' ? 'खोलें' : 'View'}
                    </button>
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={() => removeAnalysis(a.id)}
                      aria-label="Delete saved bill"
                      className="p-1.5 rounded text-outline hover:text-error cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Saved Documents */}
      {(filter === 'all' || filter === 'documents') && (
        <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
          <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
              <FileText className="w-4 h-4" />
              <span>{lang === 'hi' ? 'सहेजे गए सरकारी दस्तावेज़' : 'Saved Official Documents'}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/documents')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              {lang === 'hi' ? 'दस्तावेज़ सहायक खोलें' : 'Open Document Assistant'}
            </button>
          </div>
          {docAnalyses.length === 0 ? (
            <div className="p-8 text-center text-sm text-on-surface-variant">
              {lang === 'hi' ? 'अभी कोई दस्तावेज़ सहेजा नहीं गया है।' : 'No saved documents yet.'}
            </div>
          ) : (
            <div className="divide-y divide-outline-variant/30">
              {docAnalyses.map((a) => (
                <div key={a.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold text-primary truncate">{a.title}</div>
                    <div className="text-xs text-outline">
                      {a.issuer} {a.dueDate ? `· ${a.dueDate}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/dashboard/documents?id=${encodeURIComponent(a.id)}`)
                      }
                      className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-primary cursor-pointer"
                    >
                      {lang === 'hi' ? 'खोलें' : 'View'}
                    </button>
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={() => removeAnalysis(a.id)}
                      aria-label="Delete saved document"
                      className="p-1.5 rounded text-outline hover:text-error cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export function NotificationsView({
  data,
  loading,
  onRefresh,
  onNavigate,
}: {
  data: DashboardResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (path: string) => void;
}) {
  const { lang, t } = useLanguage();
  const { authFetch } = useAuth();
  const isOnline = useOnlineStatus();

  const markAllRead = async () => {
    if (!isOnline) return;
    const res = await authFetch('/api/notifications/read-all', { method: 'POST' });
    if (res.ok) onRefresh();
  };

  const markOneRead = async (id: string, linkPath?: string) => {
    if (isOnline) {
      await authFetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
      onRefresh();
    }
    if (linkPath) onNavigate(linkPath);
  };

  if (loading) {
    return (
      <div className="p-8 text-sm text-on-surface-variant bg-surface-container-low rounded-lg border border-outline-variant/40">
        {t.dashboard.loadingText}
      </div>
    );
  }

  const notifications = data?.notifications ?? [];
  const reminders = data?.reminders ?? [];

  return (
    <div className="space-y-6 max-w-[820px]">
      {!isOnline && (
        <div className="p-3.5 rounded-lg bg-secondary/10 border border-secondary/30 text-xs font-semibold text-secondary">
          {t.offline.readOnlyHint}
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary">
            {t.dashboard.navItems.notifications}
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            {lang === 'hi'
              ? 'शिकायत, बिल देय तिथि और दस्तावेज़ समय-सीमा की इन-ऐप सूचनाएं।'
              : 'In-app updates for your complaints, bill due dates, and document deadlines.'}
          </p>
        </div>
        {notifications.some((n) => !n.isRead) && (
          <button
            type="button"
            disabled={!isOnline}
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer disabled:opacity-40"
          >
            <CheckCheck className="w-4 h-4" />
            <span>{lang === 'hi' ? 'सभी पढ़ा हुआ चिह्नित करें' : 'Mark all read'}</span>
          </button>
        )}
      </div>

      {/* In-app only reminder policy + Active Due Reminders */}
      <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
        <div className="p-4 border-b border-outline-variant/30 bg-surface-container flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-secondary shrink-0" />
            <h2 className="font-display text-sm font-bold text-primary">
              {t.reminders.sectionTitle}
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-secondary">
            {t.reminders.inAppOnlyNote}
          </span>
        </div>
        {reminders.length === 0 ? (
          <div className="p-4 text-xs text-on-surface-variant">
            {t.reminders.emptyTitle} — {t.reminders.emptyBody}
          </div>
        ) : (
          <div className="divide-y divide-outline-variant/30">
            {reminders.map((rem) => {
              const stageBadge =
                rem.stage === 'overdue'
                  ? t.reminders.stageOverdue
                  : rem.stage === '1d'
                  ? t.reminders.stage1d
                  : t.reminders.stage3d;
              const stageClass =
                rem.stage === 'overdue'
                  ? 'bg-error text-white'
                  : rem.stage === '1d'
                  ? 'bg-secondary text-on-secondary'
                  : 'bg-tertiary-fixed text-on-tertiary-fixed-variant';
              return (
                <button
                  key={rem.key}
                  type="button"
                  onClick={() => onNavigate(rem.linkPath)}
                  className="w-full text-left p-4 hover:bg-surface-container/50 flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${stageClass}`}>
                        {stageBadge}
                      </span>
                      <span className="font-semibold text-sm text-primary">{rem.title}</span>
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      {rem.deadlineLabel} · {rem.dueDateText}
                      {rem.amountDisplay ? ` · ${rem.amountDisplay}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-primary hover:underline">
                    {t.reminders.viewItemBtn} →
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-7 h-7 text-outline mx-auto" />
            <div className="font-display text-base font-bold text-primary">
              {lang === 'hi' ? 'कोई नई सूचना नहीं है' : 'No notifications yet'}
            </div>
            <p className="text-sm text-on-surface-variant">
              {lang === 'hi'
                ? 'जब आपकी शिकायत की स्थिति बदलेगी, तो सूचनाएं यहाँ दिखाई देंगी।'
                : 'Updates will appear here when your grievance is submitted, assigned, or updated.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-outline-variant/30">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex items-start justify-between gap-4 ${
                  n.isRead ? 'bg-surface-container-lowest/40' : 'bg-surface-container-lowest'
                }`}
              >
                <button
                  type="button"
                  onClick={() => markOneRead(n.id, n.linkPath)}
                  className="text-left flex-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />}
                    <span className="font-semibold text-sm text-primary">{n.title}</span>
                  </div>
                  <p className="text-sm text-on-surface-variant mt-0.5">{n.body}</p>
                </button>

                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markOneRead(n.id)}
                    aria-label="Mark as read"
                    className="p-1.5 rounded text-primary hover:bg-surface-container cursor-pointer shrink-0"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
