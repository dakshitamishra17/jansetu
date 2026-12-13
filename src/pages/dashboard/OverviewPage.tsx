import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileScan,
  FolderOpen,
  Gavel,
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
          <div className="lg:col-span-8 h-72 rounded-lg bg-surface-container-low border border-outline-variant/40" />
          <div className="lg:col-span-4 h-72 rounded-lg bg-surface-container-low border border-outline-variant/40" />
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
  const filteredComplaints = complaints.filter((c) => {
    if (complaintFilter === 'active') return c.status !== 'Resolved';
    if (complaintFilter === 'resolved') return c.status === 'Resolved';
    return true;
  });

  const savedAnalyses = data?.savedAnalyses ?? [];
  const savedSchemes = data?.savedSchemes ?? [];
  const reminders = data?.reminders ?? [];

  // Genuine profile strength computed strictly from real account fields
  const profileChecks = [
    { label: lang === 'hi' ? 'नाम और ईमेल सत्यापित' : 'Account Name & Email', done: Boolean(user?.name && user?.email) },
    { label: lang === 'hi' ? 'वार्ड / मोहल्ला दर्ज' : 'Ward / Locality Configured', done: Boolean(user?.ward) },
    { label: lang === 'hi' ? 'शहर / जिला दर्ज' : 'City / District Configured', done: Boolean(user?.city) },
    { label: lang === 'hi' ? 'योजना या शिकायत सहेजी गई' : 'Saved Scheme or Filing', done: stats.savedSchemes > 0 || stats.totalComplaints > 0 },
  ];
  const completedChecks = profileChecks.filter((c) => c.done).length;
  const profilePercent = Math.round((completedChecks / profileChecks.length) * 100);

  const serviceIcons = [AlertTriangle, Receipt, Gavel, ShieldCheck];
  const serviceFooters = [
    `${stats.totalComplaints} ${lang === 'hi' ? 'दर्ज शिकायतें' : 'recorded filings'}`,
    `${stats.savedAnalyses} ${lang === 'hi' ? 'सहेजे गए बिल' : 'saved analyses'}`,
    lang === 'hi' ? 'English · हिंदी' : 'English · हिंदी',
    `${stats.savedSchemes} ${lang === 'hi' ? 'सहेजी गई योजनाएं' : 'saved schemes'}`,
  ];

  const formatShortDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  const wardLine = [user?.ward, user?.city].filter(Boolean).join(', ') || t.dashboard.wardNotSet;

  return (
    <div className="space-y-6 text-on-surface">
      {!isOnline && (
        <div className="p-3.5 rounded-lg bg-secondary/10 border border-secondary/30 text-xs font-semibold text-secondary">
          {t.offline.readOnlyHint}
        </div>
      )}

      {/* 1. PERSONALIZED WELCOME & WARD CONTEXT HEADER */}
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

        {/* Typographic Real Civic Stats Strip */}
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

      {/* 2. CIVIC SERVICES DESK: 4 EDITORIAL TILES */}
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

      {/* 3. TWO-COLUMN CIVIC COMMAND BODY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (65% / col-span-8) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Active Grievance Dossier */}
          <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-primary flex items-center gap-2">
                  <ClipboardCheck className="w-5 h-5 text-primary" />
                  <span>{t.dashboard.dossierTitle}</span>
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {t.dashboard.dossierSubtitle}
                </p>
              </div>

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

            {filteredComplaints.length === 0 ? (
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
              <div className="divide-y divide-outline-variant/30">
                {filteredComplaints.map((c) => {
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
                      onClick={() => onNavigate(`/dashboard/complaints?id=${encodeURIComponent(c.id)}`)}
                      className={`w-full text-left p-4 sm:p-5 hover:bg-surface-container/50 transition-colors cursor-pointer ${
                        sla.isOverdue ? 'bg-error-container/15 border-l-4 border-l-error' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="space-y-1.5 max-w-xl">
                          <div className="flex items-center gap-2 text-xs text-outline flex-wrap">
                            <span className="font-mono font-semibold text-primary">#{c.referenceNo}</span>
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
                          <h3 className="font-display text-base font-semibold text-primary">{c.title}</h3>
                          <p className="text-sm text-on-surface-variant">{c.description}</p>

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
                              <span className="text-[11px] text-on-surface-variant">
                                {sla.isOverdue
                                  ? lang === 'hi'
                                    ? `अग्रसारित: ${sla.escalationTargetHi}`
                                    : `Escalated to ${sla.escalationTargetEn}`
                                  : lang === 'hi'
                                  ? `उल्लंघन पर: ${sla.escalationTargetHi}`
                                  : `Escalates to ${sla.escalationTargetEn}`}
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
            )}
          </section>

          {/* Document & Utility Tariff Interpretations */}
          <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-outline-variant/30 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-primary flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-primary" />
                  <span>{t.dashboard.analysesTitle}</span>
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {t.dashboard.analysesSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/bills')}
                className="text-xs px-3 py-1.5 rounded bg-surface-container-lowest border border-outline-variant/60 hover:bg-surface-container text-primary font-semibold cursor-pointer whitespace-nowrap"
              >
                {t.dashboard.scanNewBtn}
              </button>
            </div>

            {savedAnalyses.length === 0 ? (
              <div className="p-8 text-center space-y-2 bg-surface-container-lowest/40">
                <h3 className="font-display text-base font-bold text-primary">
                  {t.dashboard.emptyAnalysesTitle}
                </h3>
                <p className="text-sm text-on-surface-variant max-w-md mx-auto">
                  {t.dashboard.emptyAnalysesBody}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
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
                    {savedAnalyses.map((item) => {
                      const targetPath =
                        item.kind === 'document'
                          ? `/dashboard/documents?id=${encodeURIComponent(item.id)}`
                          : `/dashboard/bills?id=${encodeURIComponent(item.id)}`;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => onNavigate(targetPath)}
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
                            {item.dueDate || formatShortDate(item.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (35% / col-span-4) */}
        <div className="lg:col-span-4 space-y-6">
          {/* 0. In-App Bill & Document Due Reminders */}
          <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
            <div className="p-4 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-primary flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-secondary shrink-0" />
                  <span>{t.reminders.panelTitle}</span>
                </h3>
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
              <div className="divide-y divide-outline-variant/30">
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
                      onClick={() => onNavigate(rem.linkPath)}
                      className="w-full text-left p-3.5 hover:bg-surface-container/50 transition-colors cursor-pointer space-y-1.5"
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

          {/* 1. Account Readiness */}
          <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
            <div className="p-4 border-b border-outline-variant/30 bg-surface-container">
              <h3 className="font-display text-base font-bold text-primary">
                {t.dashboard.readinessTitle}
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                {t.dashboard.readinessSubtitle}
              </p>
            </div>
            <div className="p-4 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-outline">{t.dashboard.profileStrength}</span>
                  <span className="font-bold text-primary tabular-nums">{profilePercent}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${profilePercent}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2 text-xs">
                {profileChecks.map((check) => (
                  <div key={check.label} className="flex items-center gap-2">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        check.done ? 'text-primary' : 'text-outline-variant'
                      }`}
                    />
                    <span className={check.done ? 'text-on-surface' : 'text-on-surface-variant'}>
                      {check.label}
                    </span>
                  </div>
                ))}
              </div>

              {(!user?.ward || !user?.city) && (
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/settings')}
                  className="w-full py-2 rounded-lg bg-surface-container-lowest hover:bg-surface-container text-primary text-xs font-semibold border border-outline-variant/70 cursor-pointer"
                >
                  {t.dashboard.completeProfileBtn}
                </button>
              )}
            </div>
          </section>

          {/* 2. Saved Welfare Schemes */}
          <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
            <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-primary">
                  {t.dashboard.savedSchemesTitle}
                </h3>
                <p className="text-xs text-on-surface-variant">{t.dashboard.savedSchemesSubtitle}</p>
              </div>
              <span className="px-2 py-0.5 rounded text-xs font-bold bg-primary/10 text-primary tabular-nums">
                {savedSchemes.length}
              </span>
            </div>

            {savedSchemes.length === 0 ? (
              <div className="p-5 text-center space-y-3 bg-surface-container-lowest/40">
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  {t.dashboard.emptySchemesBody}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/schemes')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline cursor-pointer"
                >
                  <span>{t.dashboard.browseSchemesBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/30">
                {savedSchemes.map((item) => (
                  <div key={item.id} className="p-4 hover:bg-surface-container/40">
                    <div className="text-[11px] font-semibold text-outline">
                      {item.scheme
                        ? lang === 'hi'
                          ? item.scheme.ministryHi
                          : item.scheme.ministryEn
                        : item.schemeId}
                    </div>
                    <div className="font-display text-sm font-bold text-primary mt-0.5">
                      {item.scheme
                        ? lang === 'hi'
                          ? item.scheme.titleHi
                          : item.scheme.titleEn
                        : item.schemeId}
                    </div>
                    {item.scheme && (
                      <p className="text-xs text-on-surface-variant mt-1">
                        {lang === 'hi' ? item.scheme.benefitHi : item.scheme.benefitEn}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Prototype Info & Helpdesk */}
          <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-primary">
                {t.dashboard.helpdeskTitle}
              </h3>
              <span className="text-[11px] font-semibold text-secondary">{t.prototypeBadge}</span>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {t.dashboard.helpdeskBody}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/help')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              {t.dashboard.navItems.help} →
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
