import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Bookmark,
  ClipboardCheck,
  Clock,
  FileScan,
  FileText,
  FolderOpen,
  Gavel,
  HelpCircle,
  PlusCircle,
  Receipt,
  RefreshCw,
  ShieldCheck,
  ThumbsUp,
  UserCheck,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { STATUS_LABELS } from '../../i18n/translations';
import { computeSlaState } from '../../../shared/civicSla';
import type { DashboardResponse } from '../../types';

interface OverviewPageProps {
  data: DashboardResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (path: string) => void;
}

export function OverviewPage({
  data,
  loading,
  error,
  onRetry,
  onNavigate,
}: OverviewPageProps) {
  const { lang, t } = useLanguage();
  const { user } = useAuth();
  const isOnline = useOnlineStatus();
  const [complaintFilter, setComplaintFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" aria-label={t.dashboard.loadingText}>
        <div className="h-44 rounded-lg bg-surface-container-low border border-outline-variant/40" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-40 rounded-lg bg-surface-container-low border border-outline-variant/40" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 rounded-lg bg-surface-container-low border border-outline-variant/40" />
          <div className="lg:col-span-5 h-72 rounded-lg bg-surface-container-low border border-outline-variant/40" />
        </div>
        <p className="text-center text-sm text-on-surface-variant">{t.dashboard.loadingText}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-error-container/40 border border-error/30 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 text-on-error-container">
          <AlertCircle className="w-5 h-5 text-error shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-bold">{t.dashboard.errorTitle}</h2>
            <p className="text-sm mt-0.5">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm font-semibold text-primary hover:bg-surface-container cursor-pointer shrink-0"
        >
          <RefreshCw className="w-4 h-4" />
          <span>{t.dashboard.retryBtn}</span>
        </button>
      </div>
    );
  }

  const stats = data?.stats ?? {
    activeComplaints: 0,
    resolvedComplaints: 0,
    totalComplaints: 0,
    savedSchemes: 0,
    savedAnalyses: 0,
    unreadNotifications: 0,
  };

  const complaints = data?.complaints ?? [];
  const sortedComplaints = [...complaints].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const filteredComplaints = sortedComplaints.filter((c) => {
    if (complaintFilter === 'active') return c.status !== 'Resolved';
    if (complaintFilter === 'resolved') return c.status === 'Resolved';
    return true;
  });
  const recentComplaints = filteredComplaints.slice(0, 3);

  const savedAnalyses = data?.savedAnalyses ?? [];
  const savedSchemes = data?.savedSchemes ?? [];
  const reminders = data?.reminders ?? [];

  // Compact attention counts
  const billsDueSoonCount = reminders.filter((r) => r.kind === 'bill').length;
  const docDeadlinesCount = reminders.filter((r) => r.kind === 'document').length;
  const overdueComplaintsCount = complaints.filter((c) => {
    if (c.status === 'Resolved') return false;
    return computeSlaState({
      createdAt: c.createdAt,
      category: c.category,
      department: c.department,
      status: c.status,
      slaHours: c.slaHours,
      slaDeadlineAt: c.slaDeadlineAt,
      escalatedTo: c.escalatedTo,
      nowMs,
    }).isOverdue;
  }).length;
  const hasAttentionItems =
    billsDueSoonCount > 0 || docDeadlinesCount > 0 || overdueComplaintsCount > 0;

  // Profile completeness computed strictly from real account fields
  const profileChecks = [
    Boolean(user?.name && user?.email),
    Boolean(user?.ward),
    Boolean(user?.city),
    stats.savedSchemes > 0 || stats.totalComplaints > 0,
  ];
  const completedChecks = profileChecks.filter(Boolean).length;
  const profilePercent = Math.round((completedChecks / profileChecks.length) * 100);

  const serviceIcons = [AlertTriangle, Receipt, Gavel, ShieldCheck];
  const serviceFooters = [
    `${stats.totalComplaints} ${lang === 'hi' ? 'दर्ज शिकायतें' : 'recorded filings'}`,
    `${stats.savedAnalyses} ${lang === 'hi' ? 'सहेजे गए बिल' : 'saved analyses'}`,
    'EN · हि · मर · ಕ',
    `${stats.savedSchemes} ${lang === 'hi' ? 'सहेजी गई योजनाएं' : 'saved schemes'}`,
  ];

  const formatShortDate = (iso: string) => {
    try {
      const locale =
        lang === 'hi'
          ? 'hi-IN'
          : lang === 'mr'
          ? 'mr-IN'
          : lang === 'kn'
          ? 'kn-IN'
          : 'en-IN';
      return new Date(iso).toLocaleDateString(locale, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  const wardLine =
    [user?.ward, user?.state || user?.city].filter(Boolean).join(', ') || t.dashboard.wardNotSet;

  const summaryCards = [
    {
      id: 'reminders',
      icon: BellRing,
      title: t.dashboard.summaryRemindersTitle,
      summary:
        reminders.length > 0
          ? `${reminders.length} ${t.dashboard.summaryRemindersCount}`
          : t.dashboard.summaryRemindersNone,
      path: '/dashboard/bills',
      badge: reminders.length > 0 ? String(reminders.length) : null,
    },
    {
      id: 'saved-schemes',
      icon: Bookmark,
      title: t.dashboard.summarySchemesTitle,
      summary:
        savedSchemes.length > 0
          ? `${savedSchemes.length} ${t.dashboard.summarySchemesCount}`
          : t.dashboard.summarySchemesNone,
      path: '/dashboard/saved',
      badge: savedSchemes.length > 0 ? String(savedSchemes.length) : null,
    },
    {
      id: 'interpretations',
      icon: FileText,
      title: t.dashboard.summaryInterpretationsTitle,
      summary:
        savedAnalyses.length > 0
          ? `${savedAnalyses.length} ${t.dashboard.summaryInterpretationsCount}`
          : t.dashboard.summaryInterpretationsNone,
      path: '/dashboard/documents',
      badge: savedAnalyses.length > 0 ? String(savedAnalyses.length) : null,
    },
    {
      id: 'readiness',
      icon: UserCheck,
      title: t.dashboard.summaryReadinessTitle,
      summary: `${t.dashboard.profileStrength}: ${profilePercent}% (${completedChecks}/${profileChecks.length})`,
      path: '/dashboard/settings',
      badge: `${profilePercent}%`,
    },
    {
      id: 'helpdesk',
      icon: HelpCircle,
      title: t.dashboard.summaryHelpdeskTitle,
      summary: t.dashboard.helpdeskBody,
      path: '/dashboard/help',
      badge: t.prototypeBadge,
    },
  ];

  return (
    <div className="space-y-6 text-on-surface">
      {!isOnline && (
        <div className="p-3.5 rounded-lg bg-secondary/10 border border-secondary/30 text-xs font-semibold text-secondary">
          {t.offline.readOnlyHint}
        </div>
      )}

      {/* 1. WELCOME HEADER WITH STATS STRIP */}
      <section className="bg-surface-container-low p-5 sm:p-6 rounded-lg border border-outline-variant/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary">
                {t.dashboard.greeting}, {user?.name}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                <UserCheck className="w-3.5 h-3.5" />
                <span>
                  {user?.role === 'super_admin'
                    ? lang === 'hi'
                      ? 'सुपर एडमिन'
                      : 'Super Admin'
                    : user?.role === 'officer'
                    ? lang === 'hi'
                      ? 'विभाग अधिकारी'
                      : 'Department Officer'
                    : t.dashboard.citizenBadge}{' '}
                  · {wardLine}
                </span>
              </span>
            </div>
            <p className="text-sm sm:text-base text-on-surface-variant max-w-2xl">
              {t.dashboard.welcomeDesc}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/complaints')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/95 text-on-secondary text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{t.dashboard.fileGrievanceBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/bills')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-primary text-sm font-semibold border border-outline-variant/80 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileScan className="w-4 h-4" />
              <span>{t.dashboard.uploadDocBtn}</span>
            </button>
          </div>
        </div>

        {/* Civic Stats Strip */}
        <div className="mt-6 pt-5 border-t border-outline-variant/30 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex flex-col md:border-r border-outline-variant/30 md:pr-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
              {t.dashboard.statActive}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-display text-3xl font-bold text-primary tabular-nums">
                {String(stats.activeComplaints).padStart(2, '0')}
              </span>
              <span className="text-xs text-secondary font-medium">
                {stats.activeComplaints > 0 ? t.dashboard.statActiveSub : t.dashboard.statEmptySub}
              </span>
            </div>
          </div>

          <div className="flex flex-col md:border-r border-outline-variant/30 md:pr-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
              {t.dashboard.statSchemes}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-display text-3xl font-bold text-primary tabular-nums">
                {String(stats.savedSchemes).padStart(2, '0')}
              </span>
              <span className="text-xs text-on-tertiary-container font-medium">
                {t.dashboard.statSchemesSub}
              </span>
            </div>
          </div>

          <div className="flex flex-col md:border-r border-outline-variant/30 md:pr-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
              {t.dashboard.statAnalyses}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-display text-3xl font-bold text-primary tabular-nums">
                {String(stats.savedAnalyses).padStart(2, '0')}
              </span>
              <span className="text-xs text-outline">{t.dashboard.statAnalysesSub}</span>
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
              {t.dashboard.statResolved}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-display text-3xl font-bold text-primary tabular-nums">
                {String(stats.resolvedComplaints).padStart(2, '0')}
              </span>
              <span className="text-xs text-outline">{t.dashboard.statResolvedSub}</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THE 4 SERVICE TILES */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
            {t.dashboard.servicesHeader}
          </span>
          <span className="text-xs text-on-surface-variant">{t.dashboard.servicesProtoTag}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {t.dashboard.serviceTiles.map((tile, idx) => {
            const Icon = serviceIcons[idx] || FileScan;
            return (
              <button
                key={tile.kicker}
                type="button"
                onClick={() => onNavigate(tile.path)}
                className="group p-4 rounded-lg bg-surface-container-low border border-outline-variant/50 hover:border-primary transition-all flex flex-col justify-between text-left cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-primary">
                    <span>{tile.kicker}</span>
                    <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <div className="mt-3 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded bg-primary-container text-tertiary-fixed flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <h2 className="font-display text-base font-semibold text-primary leading-snug">
                      {tile.title}
                    </h2>
                  </div>
                  <p className="mt-2 text-sm text-on-surface-variant leading-relaxed">
                    {tile.desc}
                  </p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-outline-variant/30 text-xs font-medium text-on-surface-variant tabular-nums">
                  {serviceFooters[idx]}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. COMPACT NEEDS YOUR ATTENTION CARD (HIDDEN WHEN NOTHING TO SHOW) */}
      {hasAttentionItems && (
        <section
          aria-label={t.dashboard.needsAttentionTitle}
          className="bg-surface-container-low rounded-lg border border-secondary/40 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-sm font-display font-bold text-primary shrink-0">
            <BellRing className="w-4 h-4 text-secondary shrink-0" />
            <span>{t.dashboard.needsAttentionTitle}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {billsDueSoonCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/bills')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/70 hover:border-secondary text-xs font-semibold text-primary cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5 text-secondary shrink-0" />
                <span className="tabular-nums">
                  {billsDueSoonCount}{' '}
                  {billsDueSoonCount === 1
                    ? t.dashboard.billsDueSoonSingle
                    : t.dashboard.billsDueSoonPlural}
                </span>
                <ArrowRight className="w-3 h-3 text-outline" />
              </button>
            )}

            {docDeadlinesCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/documents')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/70 hover:border-secondary text-xs font-semibold text-primary cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-secondary shrink-0" />
                <span className="tabular-nums">
                  {docDeadlinesCount}{' '}
                  {docDeadlinesCount === 1
                    ? t.dashboard.docDeadlineSingle
                    : t.dashboard.docDeadlinePlural}
                </span>
                <ArrowRight className="w-3 h-3 text-outline" />
              </button>
            )}

            {overdueComplaintsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/complaints')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-error-container/35 border border-error/40 hover:border-error text-xs font-semibold text-error cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span className="tabular-nums">
                  {overdueComplaintsCount}{' '}
                  {overdueComplaintsCount === 1
                    ? t.dashboard.complaintOverdueSingle
                    : t.dashboard.complaintOverduePlural}
                </span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* 4. TWO COLUMNS ON DESKTOP (COMPLAINTS LEFT, SUMMARY CARDS RIGHT), ONE COLUMN ON MOBILE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Active Complaints (3 most recent + View all complaints link) */}
        <section className="lg:col-span-7 bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-primary flex items-center gap-2">
                  <ClipboardCheck className="w-5 h-5 text-primary" />
                  <span>{t.dashboard.dossierTitle}</span>
                </h2>
                {filteredComplaints.length > 0 && (
                  <span className="text-[11px] font-semibold text-outline">
                    · {t.dashboard.recentThreeHint}
                  </span>
                )}
              </div>
              <p className="text-xs text-on-surface-variant mt-0.5">
                {t.dashboard.dossierSubtitle}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="inline-flex rounded border border-outline-variant/60 bg-surface-container-lowest p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setComplaintFilter('all')}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer tabular-nums ${
                    complaintFilter === 'all'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t.dashboard.filterAll} ({stats.totalComplaints})
                </button>
                <button
                  type="button"
                  onClick={() => setComplaintFilter('active')}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer tabular-nums ${
                    complaintFilter === 'active'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t.dashboard.filterActive} ({stats.activeComplaints})
                </button>
                <button
                  type="button"
                  onClick={() => setComplaintFilter('resolved')}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer tabular-nums ${
                    complaintFilter === 'resolved'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t.dashboard.filterResolved} ({stats.resolvedComplaints})
                </button>
              </div>
            </div>
          </div>

          {recentComplaints.length === 0 ? (
            <div className="p-8 text-center space-y-3 bg-surface-container-lowest/40">
              <div className="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h3 className="font-display text-base font-bold text-primary">
                  {t.dashboard.emptyComplaintsTitle}
                </h3>
                <p className="text-sm text-on-surface-variant">{t.dashboard.emptyComplaintsBody}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/complaints')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container cursor-pointer"
              >
                <span>{t.dashboard.emptyComplaintsCta}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="divide-y divide-outline-variant/30">
                {recentComplaints.map((c) => {
                  const sla = computeSlaState({
                    createdAt: c.createdAt,
                    category: c.category,
                    department: c.department,
                    status: c.status,
                    slaHours: c.slaHours,
                    slaDeadlineAt: c.slaDeadlineAt,
                    escalatedTo: c.escalatedTo,
                    nowMs,
                  });
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        onNavigate(`/dashboard/complaints?id=${encodeURIComponent(c.id)}`)
                      }
                      className={`w-full text-left p-4 sm:p-5 hover:bg-surface-container/50 transition-colors cursor-pointer ${
                        sla.isOverdue ? 'bg-error-container/15 border-l-4 border-l-error' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="space-y-1.5 max-w-xl">
                          <div className="flex items-center gap-2 text-xs text-outline flex-wrap">
                            <span className="font-mono font-semibold text-primary">
                              #{c.referenceNo}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-secondary">
                              {STATUS_LABELS[c.status]?.[lang] ?? c.status}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatShortDate(c.createdAt)}</span>
                            {(c.upvotesCount ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-container text-[11px] font-semibold text-primary">
                                <ThumbsUp className="w-3 h-3" />
                                <span className="tabular-nums">{c.upvotesCount}</span>
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-base font-semibold text-primary">
                            {c.title}
                          </h3>
                          <p className="text-sm text-on-surface-variant line-clamp-2">
                            {c.description}
                          </p>

                          {c.status !== 'Resolved' && (
                            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-outline">
                                {lang === 'hi' ? 'SLA समय-सीमा:' : 'SLA Expiry Countdown:'}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                                  sla.isOverdue ? 'text-error' : 'text-secondary'
                                }`}
                              >
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  {lang === 'hi' ? sla.countdownLabelHi : sla.countdownLabelEn}
                                </span>
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="text-right text-xs">
                          <div className="text-outline uppercase font-semibold">{c.department}</div>
                          <div className="text-primary font-semibold mt-0.5">{c.category}</div>
                          <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                            {sla.slaHours}h SLA
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="px-4 sm:px-5 py-3 border-t border-outline-variant/30 bg-surface-container-lowest/50 flex items-center justify-between gap-3">
                <span className="text-xs text-on-surface-variant tabular-nums">
                  {recentComplaints.length} / {filteredComplaints.length}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/complaints')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline cursor-pointer"
                >
                  <span>{t.dashboard.viewAllComplaints}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </section>

        {/* RIGHT COLUMN: 5 Compact Summary Cards linking to existing pages */}
        <div className="lg:col-span-5 space-y-3">
          {summaryCards.map((card) => {
            const Icon = card.icon;
            return (
              <section
                key={card.id}
                className="bg-surface-container-low rounded-lg border border-outline-variant/40 p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-surface-container border border-outline-variant/50 text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-sm font-bold text-primary">
                        {card.title}
                      </h3>
                      {card.badge && (
                        <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[11px] font-semibold text-primary tabular-nums">
                          {card.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant line-clamp-1">{card.summary}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(card.path)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/70 hover:border-primary text-xs font-semibold text-primary hover:bg-surface-container transition-colors cursor-pointer shrink-0"
                >
                  <span>{t.dashboard.viewBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
