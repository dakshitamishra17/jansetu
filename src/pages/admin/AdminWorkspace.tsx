import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  FolderOpen,
  GitMerge,
  History,
  Landmark,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  RefreshCw,
  Save,
  ShieldCheck,
  ThumbsUp,
  Timer,
  User,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { OfficerManagementPanel } from './OfficerManagementPanel';
import { LanguageSelector } from '../../components/LanguageSelector';
import { STATUS_LABELS } from '../../i18n/translations';
import {
  ALLOWED_TRANSITIONS,
  CATEGORY_LABELS,
  CIVIC_CATEGORIES,
  CIVIC_DEPARTMENTS,
  CIVIC_PRIORITIES,
  COMPLAINT_STATUSES,
  DEPARTMENT_LABELS,
  PRIORITY_LABELS,
  getCategoryVisual,
  labelFor,
  statusBadgeClass,
} from '../../constants/civic';
import { computeSlaState } from '../../../shared/civicSla';
import { CivicLeafletMap } from '../../components/CivicLeafletMap';
import type {
  AdminAnalyticsResponse,
  AdminAuditEvent,
  AdminDuplicatePeer,
  AdminMapAreasResponse,
  CivicAreaSummary,
  ComplaintRecord,
  ComplaintStatus,
  Language,
  OfficerOverviewResponse,
} from '../../types';

type WorkspaceTab = 'overview' | 'queue' | 'analytics' | 'officers';

interface AdminWorkspaceProps {
  onNavigate: (path: string) => void;
  initialTab?: WorkspaceTab;
  superAdminOnly?: boolean;
}

export function AdminWorkspace({ onNavigate, initialTab, superAdminOnly = false }: AdminWorkspaceProps) {
  const { lang, t } = useLanguage();
  const { user, authFetch, logout } = useAuth();

  const isSuperAdmin = user?.role === 'super_admin';
  const isOfficer = user?.role === 'officer';
  const isStaff = isSuperAdmin || isOfficer;
  const showOfficerOverview = isOfficer && !superAdminOnly;
  const apiBase = isOfficer ? '/api/officer' : '/api/admin';

  const [tab, setTab] = useState<WorkspaceTab>(() => {
    if (showOfficerOverview) return initialTab || 'overview';
    if (initialTab && initialTab !== 'overview') return initialTab;
    return 'queue';
  });

  useEffect(() => {
    if (showOfficerOverview) {
      setTab(initialTab || 'overview');
    } else if (initialTab && initialTab !== 'overview') {
      setTab(initialTab);
    } else if (!showOfficerOverview) {
      setTab((prev) => (prev === 'overview' ? 'queue' : prev));
    }
  }, [initialTab, showOfficerOverview]);

  // Queue filters
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterDepartment, setFilterDepartment] = useState<string>('All');
  const [filterPriority, setFilterPriority] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterOverdueOnly, setFilterOverdueOnly] = useState(false);

  const [queue, setQueue] = useState<ComplaintRecord[]>([]);
  const [queueLoading, setQueueLoading] = useState(true);
  const [queueError, setQueueError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailComplaint, setDetailComplaint] = useState<ComplaintRecord | null>(null);
  const [auditLog, setAuditLog] = useState<AdminAuditEvent[]>([]);
  const [duplicatePeers, setDuplicatePeers] = useState<AdminDuplicatePeer[]>([]);
  const [selectedDupIds, setSelectedDupIds] = useState<string[]>([]);
  const [merging, setMerging] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);
  const [mergeSuccess, setMergeSuccess] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState(false);

  // Live SLA clock
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Editable Admin Fields
  const [editCategory, setEditCategory] = useState<string>(CIVIC_CATEGORIES[0]);
  const [editDepartment, setEditDepartment] = useState<string>(CIVIC_DEPARTMENTS[0]);
  const [editPriority, setEditPriority] = useState<string>('Medium');
  const [editAssignedTo, setEditAssignedTo] = useState<string>('');
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('Submitted');
  const [publicNote, setPublicNote] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  // Officer Overview
  const [overview, setOverview] = useState<OfficerOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Analytics
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  // Area-wise Complaints Map (inside Analytics tab)
  const [areaMapData, setAreaMapData] = useState<AdminMapAreasResponse | null>(null);
  const [areaMapLoading, setAreaMapLoading] = useState(false);
  const [areaMapError, setAreaMapError] = useState<string | null>(null);
  const [areaFilterCategory, setAreaFilterCategory] = useState<string>('All');
  const [areaFilterStatus, setAreaFilterStatus] = useState<string>('All');
  const [areaFocusCoords, setAreaFocusCoords] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    areaKey?: string;
    seq?: number;
  } | null>(null);

  const loadQueue = useCallback(async () => {
    if (!isStaff) return;
    setQueueLoading(true);
    setQueueError(null);
    try {
      const params = new URLSearchParams();
      if (filterCategory !== 'All') params.set('category', filterCategory);
      if (isOfficer && user?.department) {
        params.set('department', user.department);
      } else if (filterDepartment !== 'All') {
        params.set('department', filterDepartment);
      }
      if (filterPriority !== 'All') params.set('priority', filterPriority);
      if (filterStatus !== 'All') params.set('status', filterStatus);

      const res = await authFetch(`${apiBase}/complaints?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load incoming queue.');
      const list: ComplaintRecord[] = data.complaints || [];
      setQueue(list);
      if (list.length > 0 && (!selectedId || !list.some((c) => c.id === selectedId))) {
        setSelectedId(list[0].id);
      } else if (list.length === 0) {
        setSelectedId(null);
        setDetailComplaint(null);
        setAuditLog([]);
      }
    } catch (err) {
      setQueueError(err instanceof Error ? err.message : 'Unable to load incoming queue.');
    } finally {
      setQueueLoading(false);
    }
  }, [
    isStaff,
    isOfficer,
    user?.department,
    apiBase,
    authFetch,
    filterCategory,
    filterDepartment,
    filterPriority,
    filterStatus,
    selectedId,
  ]);

  const loadDetail = useCallback(
    async (id: string) => {
      if (!isStaff) return;
      setDetailLoading(true);
      setDetailError(null);
      setSaveError(null);
      setSaveSuccess(null);
      setPhotoError(false);
      try {
        const res = await authFetch(`${apiBase}/complaints/${encodeURIComponent(id)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to fetch complaint details.');
        const c: ComplaintRecord = data.complaint;
        setDetailComplaint(c);
        setAuditLog(data.auditLog || []);
        setDuplicatePeers(Array.isArray(data.duplicatePeers) ? data.duplicatePeers : []);
        setSelectedDupIds([]);
        setMergeError(null);
        setMergeSuccess(null);
        setEditCategory(c.category);
        setEditDepartment(c.department);
        setEditPriority(c.priority);
        setEditAssignedTo(c.assignedTo || '');
        setEditStatus(c.status);
        setResolutionNotes(c.resolutionNotes || '');
        setPublicNote('');
        setInternalNote('');
      } catch (err) {
        setDetailError(err instanceof Error ? err.message : 'Unable to load complaint detail.');
      } finally {
        setDetailLoading(false);
      }
    },
    [isStaff, apiBase, authFetch]
  );

  const handleMergeDuplicates = async () => {
    if (!detailComplaint || selectedDupIds.length === 0 || merging) return;
    setMerging(true);
    setMergeError(null);
    setMergeSuccess(null);
    try {
      const res = await authFetch(
        `${apiBase}/complaints/${encodeURIComponent(detailComplaint.id)}/merge`,
        {
          method: 'POST',
          body: JSON.stringify({ duplicateIds: selectedDupIds }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to merge duplicate complaints.');
      setMergeSuccess(
        lang === 'hi'
          ? `${data.mergedRefs.length} डुप्लीकेट शिकायतों को #${detailComplaint.referenceNo} में विलय किया गया।`
          : `Merged ${data.mergedRefs.length} duplicate report(s) into #${detailComplaint.referenceNo}.`
      );
      await loadDetail(detailComplaint.id);
      await loadQueue();
    } catch (err) {
      setMergeError(err instanceof Error ? err.message : 'Unable to merge duplicates.');
    } finally {
      setMerging(false);
    }
  };

  const loadOverview = useCallback(async () => {
    if (!showOfficerOverview) return;
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await authFetch('/api/officer/overview');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load department overview.');
      setOverview(data);
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : 'Unable to load department overview.');
    } finally {
      setOverviewLoading(false);
    }
  }, [showOfficerOverview, authFetch]);

  const loadAnalytics = useCallback(async () => {
    if (!isStaff) return;
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    try {
      const res = await authFetch(`${apiBase}/analytics`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch analytics.');
      setAnalytics(data);
    } catch (err) {
      setAnalyticsError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, [isStaff, apiBase, authFetch]);

  const loadAreaMap = useCallback(async () => {
    if (!isStaff) return;
    setAreaMapLoading(true);
    setAreaMapError(null);
    try {
      const params = new URLSearchParams();
      if (areaFilterCategory && areaFilterCategory !== 'All') {
        params.set('category', areaFilterCategory);
      }
      if (areaFilterStatus && areaFilterStatus !== 'All') {
        params.set('status', areaFilterStatus);
      }
      const qs = params.toString();
      const res = await authFetch(`${apiBase}/map-areas${qs ? `?${qs}` : ''}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load area-wise complaint map.');
      setAreaMapData(data);
    } catch (err) {
      setAreaMapError(err instanceof Error ? err.message : 'Unable to load area-wise complaint map.');
    } finally {
      setAreaMapLoading(false);
    }
  }, [isStaff, apiBase, authFetch, areaFilterCategory, areaFilterStatus]);

  useEffect(() => {
    if (showOfficerOverview && tab === 'overview') {
      loadOverview();
    }
  }, [showOfficerOverview, tab, loadOverview]);

  useEffect(() => {
    if (isStaff && tab === 'queue') {
      loadQueue();
    }
  }, [isStaff, tab, loadQueue]);

  useEffect(() => {
    if (isStaff && tab === 'queue' && selectedId) {
      loadDetail(selectedId);
    }
  }, [isStaff, tab, selectedId, loadDetail]);

  useEffect(() => {
    if (isStaff && tab === 'analytics') {
      loadAnalytics();
    }
  }, [isStaff, tab, loadAnalytics]);

  useEffect(() => {
    if (isStaff && tab === 'analytics') {
      loadAreaMap();
    }
  }, [isStaff, tab, loadAreaMap]);

  const handleAdminUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailComplaint) return;
    setSaveError(null);
    setSaveSuccess(null);

    if (editStatus === 'Resolved' && resolutionNotes.trim().length < 5) {
      setSaveError(
        lang === 'hi'
          ? 'स्थिति "समाधान हो गया" करने से पहले समाधान टिप्पणी लिखना अनिवार्य है।'
          : 'Resolution notes (at least 5 characters) are required before marking a complaint as Resolved.'
      );
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch(`${apiBase}/complaints/${encodeURIComponent(detailComplaint.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          category: editCategory,
          department: isOfficer ? detailComplaint.department : editDepartment,
          priority: editPriority,
          assignedTo: editAssignedTo.trim(),
          status: editStatus,
          publicNote: publicNote.trim(),
          internalNote: internalNote.trim(),
          resolutionNotes: resolutionNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update complaint.');

      setSaveSuccess(
        lang === 'hi'
          ? 'शिकायत और ऑडिट लॉग सफलतापूर्वक अद्यतन किए गए।'
          : 'Complaint updated and recorded in audit log.'
      );
      await loadDetail(detailComplaint.id);
      await loadQueue();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  if (!isStaff) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-surface-container-lowest rounded-xl border border-error/30 p-6 space-y-4 text-center">
          <Lock className="w-8 h-8 text-error mx-auto" />
          <div className="text-xs font-bold uppercase tracking-wider text-error">HTTP 403 · Forbidden</div>
          <h1 className="font-display text-xl font-bold text-primary">
            {lang === 'hi' ? 'प्रवेश अस्वीकृत' : 'Officer or Super Admin Access Required'}
          </h1>
          <p className="text-sm text-on-surface-variant">
            {lang === 'hi'
              ? 'यह कार्यक्षेत्र केवल अधिकृत विभाग अधिकारियों और सुपर एडमिन के लिए है। नागरिक खातों को अनुमति नहीं है।'
              : 'This workspace is restricted to approved Department Officers and Super Admins. Citizen accounts cannot access this route.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/officer/login')}
              className="px-4 py-2 rounded-lg bg-[#15261f] text-white text-xs font-semibold cursor-pointer"
            >
              {lang === 'hi' ? 'अधिकारी पोर्टल लॉगिन' : 'Officer Portal Login'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin/login')}
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer"
            >
              {lang === 'hi' ? 'सुपर एडमिन लॉगिन' : 'Super Admin Login'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/dashboard')}
              className="px-4 py-2 rounded-lg border border-outline-variant text-xs font-semibold text-primary cursor-pointer"
            >
              {t.nav.dashboard}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if ((tab === 'officers' || superAdminOnly) && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-surface-container-lowest rounded-xl border border-error/30 p-6 space-y-4 text-center">
          <Lock className="w-8 h-8 text-error mx-auto" />
          <div className="text-xs font-bold uppercase tracking-wider text-error">HTTP 403 · Forbidden</div>
          <h1 className="font-display text-xl font-bold text-primary">
            {lang === 'hi' ? 'केवल सुपर एडमिन अनुमति' : 'Super Admin Privileges Required'}
          </h1>
          <p className="text-sm text-on-surface-variant">
            {lang === 'hi'
              ? 'अधिकारी पहुंच अनुरोध और खाता प्रबंधन केवल सुपर एडमिन के लिए सीमित है।'
              : 'Officer access approvals and suspension controls are restricted strictly to Super Admins.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTab('queue');
                onNavigate('/officer');
              }}
              className="px-4 py-2 rounded-lg bg-[#15261f] text-white text-xs font-semibold cursor-pointer"
            >
              {lang === 'hi' ? 'अधिकारी कार्यक्षेत्र पर वापस जाएं' : 'Back to Officer Workspace'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const allowedNextStatuses = detailComplaint
    ? [detailComplaint.status, ...(ALLOWED_TRANSITIONS[detailComplaint.status] || [])]
    : [];

  const dateLocale =
    lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : lang === 'kn' ? 'kn-IN' : 'en-IN';

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(dateLocale, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const formatTodayDate = (iso?: string) => {
    try {
      return new Date(iso || Date.now()).toLocaleDateString(dateLocale, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return new Date().toLocaleDateString('en-IN');
    }
  };

  const openComplaintInQueue = (complaintId: string) => {
    setFilterCategory('All');
    setFilterPriority('All');
    setFilterStatus('All');
    setFilterOverdueOnly(false);
    setSelectedId(complaintId);
    setTab('queue');
  };

  const priorityBadgeStyle = (priority: string) => {
    switch (priority) {
      case 'Urgent':
        return 'bg-error text-white border-error';
      case 'High':
        return 'bg-error-container text-on-error-container border-error/40';
      case 'Medium':
        return 'bg-tertiary-fixed/70 text-on-tertiary-fixed-variant border-outline-variant';
      case 'Low':
      default:
        return 'bg-surface-container-high text-on-surface-variant border-outline-variant/60';
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Dedicated Officer / Super Admin Top Bar */}
      <header
        className={`sticky top-0 z-40 text-white border-b ${
          isOfficer
            ? 'bg-[#0e1a15] border-[#253b31]'
            : 'bg-primary text-on-primary border-primary-container'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-9 h-9 rounded-lg text-tertiary-fixed flex items-center justify-center border shrink-0 ${
                isOfficer
                  ? 'bg-[#1c3329] border-[#325144]'
                  : 'bg-primary-container border-on-primary-container/30'
              }`}
            >
              <Landmark className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-base font-bold tracking-tight">JANSETU</span>
                <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed-variant font-bold">
                  {isOfficer
                    ? lang === 'hi'
                      ? 'विभाग अधिकारी पोर्टल (प्रोटोटाइप)'
                      : 'Department Officer Portal (Prototype)'
                    : lang === 'hi'
                    ? 'सुपर एडमिन कार्यक्षेत्र'
                    : 'Super Admin Workspace'}
                </span>
              </div>
              <div className="text-[11px] text-primary-fixed-dim truncate">
                {user.name}
                {isOfficer && user.department
                  ? ` · ${labelFor(DEPARTMENT_LABELS, user.department, lang)}`
                  : ''}{' '}
                · {t.prototypeBadge}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
            <div className="inline-flex flex-wrap rounded-lg bg-black/20 p-0.5 border border-white/15 text-xs font-semibold">
              {showOfficerOverview && (
                <button
                  type="button"
                  onClick={() => setTab('overview')}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md cursor-pointer ${
                    tab === 'overview'
                      ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                      : 'text-primary-fixed hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>{t.officerOverview.tabOverview}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setTab('queue');
                  if (isSuperAdmin && window.location.pathname === '/admin/officers') {
                    onNavigate('/admin');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md cursor-pointer ${
                  tab === 'queue'
                    ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                    : 'text-primary-fixed hover:text-white'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>{showOfficerOverview ? t.officerOverview.tabQueue : lang === 'hi' ? 'शिकायत कतार' : 'Incoming Queue'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('analytics');
                  if (isSuperAdmin && window.location.pathname === '/admin/officers') {
                    onNavigate('/admin');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md cursor-pointer ${
                  tab === 'analytics'
                    ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                    : 'text-primary-fixed hover:text-white'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{showOfficerOverview ? t.officerOverview.tabAnalytics : lang === 'hi' ? 'विश्लेषिकी' : 'Analytics'}</span>
              </button>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('officers');
                    onNavigate('/admin/officers');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md cursor-pointer ${
                    tab === 'officers'
                      ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant'
                      : 'text-primary-fixed hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'अधिकारी प्रबंधन' : 'Officers'}</span>
                </button>
              )}
            </div>

            {/* Language Dropdown */}
            <LanguageSelector variant="dark" compact />

            <button
              type="button"
              onClick={async () => {
                await logout();
                onNavigate(isOfficer ? '/officer/login' : '/admin/login');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 text-xs font-semibold text-primary-fixed hover:bg-black/20 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.nav.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {/* OFFICER OVERVIEW HOME SCREEN (Officer Role Only) */}
        {tab === 'overview' && showOfficerOverview && (
          <div className="space-y-6">
            {/* Greeting + Department + Today's Date */}
            <section className="bg-surface-container-low p-5 sm:p-6 rounded-lg border border-outline-variant/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-[#15261f] text-tertiary-fixed">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {labelFor(
                        DEPARTMENT_LABELS,
                        overview?.department || user.department,
                        lang
                      )}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
                    <Calendar className="w-3.5 h-3.5 text-primary" />
                    <span>
                      {t.officerOverview.todayLabel}: {formatTodayDate(overview?.todayIso)}
                    </span>
                  </span>
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-primary">
                  {t.officerOverview.greeting}, {user.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={loadOverview}
                  disabled={overviewLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${overviewLoading ? 'animate-spin' : ''}`} />
                  <span>{t.officerOverview.refreshBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('queue')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#15261f] text-white text-xs font-semibold hover:bg-[#1e3227] cursor-pointer"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>{t.officerOverview.openQueueBtn}</span>
                </button>
              </div>
            </section>

            {overviewError && (
              <div className="bg-error-container/40 border border-error/30 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 text-on-error-container">
                  <AlertCircle className="w-5 h-5 text-error shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-sm font-bold">{t.officerOverview.errorTitle}</h2>
                    <p className="text-xs mt-0.5">{overviewError}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={loadOverview}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t.officerOverview.retryBtn}</span>
                </button>
              </div>
            )}

            {overviewLoading && !overview ? (
              <div className="space-y-6 animate-pulse" aria-label={t.officerOverview.loadingText}>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-32 rounded-lg bg-surface-container-low border border-outline-variant/40"
                    />
                  ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 h-72 rounded-lg bg-surface-container-low border border-outline-variant/40" />
                  <div className="lg:col-span-7 h-72 rounded-lg bg-surface-container-low border border-outline-variant/40" />
                </div>
                <div className="h-64 rounded-lg bg-surface-container-low border border-outline-variant/40" />
                <p className="text-center text-sm text-on-surface-variant flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  <span>{t.officerOverview.loadingText}</span>
                </p>
              </div>
            ) : overview ? (
              <>
                {/* 4 Summary Cards */}
                <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                        {t.officerOverview.cardAssignedTitle}
                      </span>
                      <ClipboardList className="w-4 h-4 text-primary shrink-0" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-3xl font-bold text-primary tabular-nums">
                        {overview.summary.assignedToMeCount}
                      </span>
                      <span className="text-lg font-semibold text-on-surface-variant tabular-nums">
                        / {overview.summary.openCount}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant tabular-nums">
                      {overview.summary.assignedToMeCount} · {overview.summary.openCount}{' '}
                      {t.officerOverview.cardAssignedSub}
                    </p>
                  </div>

                  <div
                    className={`p-5 rounded-lg border space-y-2 ${
                      overview.summary.overdueCount > 0
                        ? 'bg-error-container/25 border-error/40'
                        : 'bg-surface-container-lowest border-outline-variant/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                        {t.officerOverview.cardOverdueTitle}
                      </span>
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          overview.summary.overdueCount > 0 ? 'text-error' : 'text-primary'
                        }`}
                      />
                    </div>
                    <div
                      className={`font-display text-3xl font-bold tabular-nums ${
                        overview.summary.overdueCount > 0 ? 'text-error' : 'text-primary'
                      }`}
                    >
                      {overview.summary.overdueCount}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      {t.officerOverview.cardOverdueSub}
                    </p>
                  </div>

                  <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                        {t.officerOverview.cardResolvedTodayTitle}
                      </span>
                      <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                    </div>
                    <div className="font-display text-3xl font-bold text-primary tabular-nums">
                      {overview.summary.resolvedTodayCount}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      {t.officerOverview.cardResolvedTodaySub}
                    </p>
                  </div>

                  <div className="bg-surface-container-lowest p-5 rounded-lg border border-outline-variant/60 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                        {t.officerOverview.cardAvgTimeTitle}
                      </span>
                      <Timer className="w-4 h-4 text-secondary shrink-0" />
                    </div>
                    <div className="font-display text-3xl font-bold text-primary tabular-nums">
                      {overview.summary.averageResolutionHours !== null
                        ? `${overview.summary.averageResolutionHours} ${t.officerOverview.hoursUnit}`
                        : '—'}
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      {overview.summary.averageResolutionHours !== null
                        ? t.officerOverview.cardAvgTimeSub
                        : t.officerOverview.noResolutionData}
                    </p>
                  </div>
                </section>

                {/* Complaints by Category (CSS Bars) + Priority Queue (Top 5) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Complaints by category */}
                  <section className="lg:col-span-5 bg-surface-container-low rounded-lg border border-outline-variant/50 overflow-hidden">
                    <div className="p-4 sm:p-5 border-b border-outline-variant/30 bg-surface-container">
                      <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-primary" />
                        <span>{t.officerOverview.categoryChartTitle}</span>
                      </h2>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        {t.officerOverview.categoryChartSubtitle}
                      </p>
                    </div>

                    {overview.byCategory.length === 0 ? (
                      <div className="p-8 text-center space-y-2 bg-surface-container-lowest/40">
                        <FolderOpen className="w-6 h-6 text-outline mx-auto" />
                        <div className="font-display text-sm font-bold text-primary">
                          {t.officerOverview.categoryEmptyTitle}
                        </div>
                        <p className="text-xs text-on-surface-variant">
                          {t.officerOverview.categoryEmptyBody}
                        </p>
                      </div>
                    ) : (
                      <div className="p-4 sm:p-5 space-y-4 bg-surface-container-lowest">
                        {(() => {
                          const maxCount = Math.max(...overview.byCategory.map((b) => b.count), 1);
                          return overview.byCategory.map((item) => {
                            const widthPct = Math.max(6, Math.round((item.count / maxCount) * 100));
                            return (
                              <div key={item.category} className="space-y-1.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-on-surface truncate">
                                    {labelFor(CATEGORY_LABELS, item.category, lang)}
                                  </span>
                                  <span className="font-bold text-primary tabular-nums shrink-0">
                                    {item.count} ({item.openCount} {t.officerOverview.openCountLabel})
                                  </span>
                                </div>
                                <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
                                  <div
                                    className="h-full bg-primary rounded-full transition-all duration-300"
                                    style={{ width: `${widthPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    )}
                  </section>

                  {/* Priority Queue (Top 5 most urgent open complaints) */}
                  <section className="lg:col-span-7 bg-surface-container-low rounded-lg border border-outline-variant/50 overflow-hidden">
                    <div className="p-4 sm:p-5 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-secondary" />
                          <span>{t.officerOverview.priorityQueueTitle}</span>
                        </h2>
                        <p className="text-xs text-on-surface-variant mt-0.5">
                          {t.officerOverview.priorityQueueSubtitle}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded text-xs font-bold bg-primary/10 text-primary tabular-nums">
                        {overview.priorityQueue.length}
                      </span>
                    </div>

                    {overview.priorityQueue.length === 0 ? (
                      <div className="p-8 text-center space-y-2 bg-surface-container-lowest/40">
                        <CheckCircle2 className="w-6 h-6 text-primary mx-auto" />
                        <div className="font-display text-sm font-bold text-primary">
                          {t.officerOverview.priorityEmptyTitle}
                        </div>
                        <p className="text-xs text-on-surface-variant">
                          {t.officerOverview.priorityEmptyBody}
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-outline-variant/30 bg-surface-container-lowest">
                        {overview.priorityQueue.map((item) => (
                          <div
                            key={item.id}
                            className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              item.isOverdue ? 'bg-error-container/15 border-l-4 border-l-error' : ''
                            }`}
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono font-bold text-primary">
                                  #{item.referenceNo}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${priorityBadgeStyle(
                                    item.priority
                                  )}`}
                                >
                                  {labelFor(PRIORITY_LABELS, item.priority, lang)}
                                </span>
                                {item.isOverdue && (
                                  <span className="px-1.5 py-0.5 rounded bg-error text-white text-[10px] font-bold">
                                    {t.officerOverview.overdueBadge}
                                  </span>
                                )}
                                <span className="text-[11px] text-outline">
                                  {STATUS_LABELS[item.status]?.[lang] ?? item.status}
                                </span>
                              </div>
                              <div className="font-display font-bold text-sm text-primary line-clamp-1">
                                {item.title}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                                <MapPin className="w-3.5 h-3.5 text-outline shrink-0" />
                                <span className="truncate">{item.generalArea}</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openComplaintInQueue(item.id)}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container cursor-pointer shrink-0"
                            >
                              <span>{t.officerOverview.openBtn}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>

                {/* Recent Activity (Latest 8 events from complaint_events for this department) */}
                <section className="bg-surface-container-low rounded-lg border border-outline-variant/50 overflow-hidden">
                  <div className="p-4 sm:p-5 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
                        <History className="w-4 h-4 text-primary" />
                        <span>{t.officerOverview.recentActivityTitle}</span>
                      </h2>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        {t.officerOverview.recentActivitySubtitle}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded text-xs font-bold bg-primary/10 text-primary tabular-nums">
                      {overview.recentActivity.length}
                    </span>
                  </div>

                  {overview.recentActivity.length === 0 ? (
                    <div className="p-8 text-center space-y-2 bg-surface-container-lowest/40">
                      <History className="w-6 h-6 text-outline mx-auto" />
                      <div className="font-display text-sm font-bold text-primary">
                        {t.officerOverview.recentActivityEmptyTitle}
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        {t.officerOverview.recentActivityEmptyBody}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-outline-variant/30 bg-surface-container-lowest">
                      {overview.recentActivity.map((evt) => (
                        <div
                          key={evt.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-container/35 transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-primary">
                                #{evt.referenceNo}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${statusBadgeClass(
                                  evt.status
                                )}`}
                              >
                                {STATUS_LABELS[evt.status]?.[lang] ?? evt.status}
                              </span>
                              <span className="font-semibold text-on-surface">
                                {evt.actorName || evt.actorRole}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-primary truncate">
                              {evt.complaintTitle}
                            </div>
                            <p className="text-xs text-on-surface-variant line-clamp-2">
                              {evt.auditSummary || evt.publicNote}
                            </p>
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                            <span className="text-[11px] text-outline tabular-nums">
                              {formatDate(evt.createdAt)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openComplaintInQueue(evt.complaintId)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                            >
                              <span>{t.officerOverview.openBtn}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            ) : null}
          </div>
        )}

        {/* TAB 1: INCOMING COMPLAINTS QUEUE */}
        {tab === 'queue' && (
          <div className="space-y-5">
            {/* Filters Bar */}
            <div className="bg-surface-container-low p-4 rounded-lg border border-outline-variant/50 flex flex-wrap items-end justify-between gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 min-w-[280px]">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-outline mb-1">
                    {t.trackPage.category}
                  </label>
                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs font-semibold focus:outline-none focus:border-primary"
                  >
                    <option value="All">{lang === 'hi' ? 'सभी श्रेणियां' : 'All Categories'}</option>
                    {CIVIC_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {labelFor(CATEGORY_LABELS, c, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase text-outline mb-1">
                    {t.trackPage.department}
                  </label>
                  <select
                    value={isOfficer ? user?.department || '' : filterDepartment}
                    disabled={isOfficer}
                    onChange={(e) => setFilterDepartment(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs font-semibold focus:outline-none focus:border-primary disabled:bg-surface-container disabled:text-on-surface-variant"
                  >
                    {!isOfficer && (
                      <option value="All">{lang === 'hi' ? 'सभी विभाग' : 'All Departments'}</option>
                    )}
                    {CIVIC_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {labelFor(DEPARTMENT_LABELS, d, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase text-outline mb-1">
                    {t.trackPage.priority}
                  </label>
                  <select
                    value={filterPriority}
                    onChange={(e) => setFilterPriority(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs font-semibold focus:outline-none focus:border-primary"
                  >
                    <option value="All">{lang === 'hi' ? 'सभी प्राथमिकताएं' : 'All Priorities'}</option>
                    {CIVIC_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {labelFor(PRIORITY_LABELS, p, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase text-outline mb-1">
                    {lang === 'hi' ? 'स्थिति' : 'Status'}
                  </label>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs font-semibold focus:outline-none focus:border-primary"
                  >
                    <option value="All">{lang === 'hi' ? 'सभी स्थितियां' : 'All Statuses'}</option>
                    {COMPLAINT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]?.[lang] ?? s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {(() => {
                  const overdueCount = queue.filter((q) =>
                    computeSlaState({
                      createdAt: q.createdAt,
                      category: q.category,
                      department: q.department,
                      status: q.status,
                      slaHours: q.slaHours,
                      slaDeadlineAt: q.slaDeadlineAt,
                      escalatedTo: q.escalatedTo,
                      nowMs,
                    }).isOverdue
                  ).length;
                  return (
                    <button
                      type="button"
                      onClick={() => setFilterOverdueOnly((prev) => !prev)}
                      aria-pressed={filterOverdueOnly}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        filterOverdueOnly
                          ? 'bg-error text-white border-error'
                          : overdueCount > 0
                          ? 'bg-error-container/50 text-error border-error/40 hover:bg-error-container/70'
                          : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span className="tabular-nums">
                        {lang === 'hi'
                          ? `केवल विलंबित (${overdueCount})`
                          : `Overdue SLA (${overdueCount})`}
                      </span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={loadQueue}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'रीफ्रेश करें' : 'Refresh Queue'}</span>
                </button>
              </div>
            </div>

            {queueError && (
              <div className="p-4 rounded-lg bg-error-container/40 border border-error/30 text-sm text-on-error-container">
                {queueError}
              </div>
            )}

            {queueLoading ? (
              <div className="p-12 bg-surface-container-low rounded-lg border border-outline-variant/40 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                <span>{lang === 'hi' ? 'शिकायत कतार लोड हो रही है...' : 'Loading incoming complaints...'}</span>
              </div>
            ) : queue.length === 0 ? (
              <div className="p-12 bg-surface-container-low rounded-lg border border-outline-variant/40 text-center text-sm text-on-surface-variant">
                {lang === 'hi'
                  ? 'चयनित फ़िल्टर के लिए कतार में कोई शिकायत नहीं मिली।'
                  : 'No complaints match the active filters.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Queue Column */}
                <div className="lg:col-span-5 bg-surface-container-low rounded-lg border border-outline-variant/50 divide-y divide-outline-variant/30 overflow-hidden">
                  <div className="px-4 py-3 bg-surface-container text-xs font-bold text-primary flex items-center justify-between">
                    <span>
                      {lang === 'hi' ? 'प्राप्त शिकायत कतार' : 'Incoming Queue'} (
                      {
                        queue.filter((item) =>
                          !filterOverdueOnly
                            ? true
                            : computeSlaState({
                                createdAt: item.createdAt,
                                category: item.category,
                                department: item.department,
                                status: item.status,
                                slaHours: item.slaHours,
                                slaDeadlineAt: item.slaDeadlineAt,
                                escalatedTo: item.escalatedTo,
                                nowMs,
                              }).isOverdue
                        ).length
                      }
                      )
                    </span>
                    <span className="text-[11px] text-outline">
                      {lang === 'hi' ? 'चुनने के लिए क्लिक करें' : 'Select to manage'}
                    </span>
                  </div>
                  {queue
                    .filter((item) =>
                      !filterOverdueOnly
                        ? true
                        : computeSlaState({
                            createdAt: item.createdAt,
                            category: item.category,
                            department: item.department,
                            status: item.status,
                            slaHours: item.slaHours,
                            slaDeadlineAt: item.slaDeadlineAt,
                            escalatedTo: item.escalatedTo,
                            nowMs,
                          }).isOverdue
                    )
                    .map((item) => {
                      const active = item.id === selectedId;
                      const sla = computeSlaState({
                        createdAt: item.createdAt,
                        category: item.category,
                        department: item.department,
                        status: item.status,
                        slaHours: item.slaHours,
                        slaDeadlineAt: item.slaDeadlineAt,
                        escalatedTo: item.escalatedTo,
                        nowMs,
                      });
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className={`w-full text-left p-4 transition-colors cursor-pointer ${
                            active
                              ? 'bg-surface-container-lowest border-l-4 border-l-primary'
                              : sla.isOverdue
                              ? 'bg-error-container/25 hover:bg-error-container/35 border-l-4 border-l-error'
                              : 'hover:bg-surface-container/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-bold text-primary">
                                #{item.referenceNo}
                              </span>
                              {item.isPrototype && (
                                <span className="px-1.5 py-0.5 rounded bg-tertiary-fixed/60 text-[10px] font-semibold text-on-tertiary-fixed-variant">
                                  {t.prototypeBadge}
                                </span>
                              )}
                              {sla.isOverdue && (
                                <span className="px-1.5 py-0.5 rounded bg-error text-white text-[10px] font-bold">
                                  {lang === 'hi' ? 'विलंबित SLA' : 'OVERDUE'}
                                </span>
                              )}
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusBadgeClass(
                                item.status
                              )}`}
                            >
                              {STATUS_LABELS[item.status]?.[lang] ?? item.status}
                            </span>
                          </div>
                          <div className="font-display font-bold text-sm text-primary mt-1 line-clamp-1">
                            {item.title}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
                            <span>
                              {item.citizenName} · {labelFor(PRIORITY_LABELS, item.priority, lang)}
                            </span>
                            <span className="flex items-center gap-2">
                              {(item.upvotesCount ?? 0) > 0 && (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-primary">
                                  <ThumbsUp className="w-3 h-3" />
                                  {item.upvotesCount}
                                </span>
                              )}
                              <span>{labelFor(DEPARTMENT_LABELS, item.department, lang)}</span>
                            </span>
                          </div>
                          {item.status !== 'Resolved' && (
                            <div
                              className={`mt-1 text-[11px] font-semibold tabular-nums ${
                                sla.isOverdue ? 'text-error' : 'text-secondary'
                              }`}
                            >
                              {lang === 'hi' ? sla.countdownLabelHi : sla.countdownLabelEn}
                            </div>
                          )}
                        </button>
                      );
                    })}
                </div>

                {/* Admin Detail & Management Panel */}
                <div className="lg:col-span-7 space-y-6">
                  {detailLoading && !detailComplaint ? (
                    <div className="p-12 bg-surface-container-lowest rounded-lg border border-outline-variant/60 flex items-center justify-center gap-2 text-sm">
                      <Loader2 className="w-5 h-5 animate-spin text-primary" />
                      <span>{lang === 'hi' ? 'लोड हो रहा है...' : 'Loading complaint record...'}</span>
                    </div>
                  ) : detailError ? (
                    <div className="p-5 rounded-lg bg-error-container/40 border border-error/30 text-sm text-on-error-container">
                      {detailError}
                    </div>
                  ) : detailComplaint ? (
                    <div className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 sm:p-6 space-y-6">
                      {/* Header Info */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-surface-container text-primary">
                              #{detailComplaint.referenceNo}
                            </span>
                            {detailComplaint.isPrototype && (
                              <span className="px-2 py-0.5 rounded bg-tertiary-fixed/60 text-xs font-semibold text-on-tertiary-fixed-variant">
                                {t.prototypeBadge}
                              </span>
                            )}
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded border text-xs font-bold ${statusBadgeClass(
                              detailComplaint.status
                            )}`}
                          >
                            {STATUS_LABELS[detailComplaint.status]?.[lang] ?? detailComplaint.status}
                          </span>
                        </div>

                        <h2 className="font-display text-xl font-bold text-primary">
                          {detailComplaint.title}
                        </h2>
                        <p className="text-sm text-on-surface-variant leading-relaxed">
                          {detailComplaint.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-on-surface-variant">
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-primary" />
                            <strong>{detailComplaint.citizenName}</strong> ({detailComplaint.citizenEmail})
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-primary" />
                            <span className="tabular-nums">{formatDate(detailComplaint.createdAt)}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-primary">
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span className="tabular-nums">
                              {detailComplaint.upvotesCount ?? 0}{' '}
                              {lang === 'hi' ? 'नागरिक समर्थन' : 'supporters'}
                            </span>
                          </span>
                        </div>
                      </div>

                      {/* SLA Status & Escalation Banner */}
                      {(() => {
                        const sla = computeSlaState({
                          createdAt: detailComplaint.createdAt,
                          category: detailComplaint.category,
                          department: detailComplaint.department,
                          status: detailComplaint.status,
                          slaHours: detailComplaint.slaHours,
                          slaDeadlineAt: detailComplaint.slaDeadlineAt,
                          escalatedTo: detailComplaint.escalatedTo,
                          nowMs,
                        });
                        return (
                          <div
                            className={`p-3.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                              sla.isOverdue
                                ? 'bg-error-container/40 border-error/40 text-on-error-container'
                                : 'bg-surface-container-low border-outline-variant/50'
                            }`}
                          >
                            <div className="flex items-center gap-2 font-bold">
                              {sla.isOverdue ? (
                                <AlertTriangle className="w-4 h-4 text-error shrink-0" />
                              ) : (
                                <Clock className="w-4 h-4 text-secondary shrink-0" />
                              )}
                              <span className={sla.isOverdue ? 'text-error' : 'text-primary'}>
                                {lang === 'hi' ? sla.countdownLabelHi : sla.countdownLabelEn}
                              </span>
                            </div>
                            <span className="text-[11px]">
                              {sla.isOverdue
                                ? lang === 'hi'
                                  ? `अग्रसारित: ${sla.escalationTargetHi}`
                                  : `Escalated to ${sla.escalationTargetEn}`
                                : lang === 'hi'
                                ? `${sla.slaHours}h लक्ष्य · उल्लंघन पर: ${sla.escalationTargetHi}`
                                : `${sla.slaHours}h SLA · Escalates to ${sla.escalationTargetEn}`}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Duplicate Group / Merge Panel */}
                      {duplicatePeers.length > 0 && (
                        <div className="p-4 rounded-lg bg-tertiary-fixed/30 border border-outline-variant/70 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-primary">
                              <GitMerge className="w-4 h-4 text-secondary shrink-0" />
                              <span>
                                {lang === 'hi'
                                  ? `संभावित डुप्लीकेट समूह (${duplicatePeers.length})`
                                  : `Duplicate Group & Nearby Matches (${duplicatePeers.length})`}
                              </span>
                            </div>
                            {detailComplaint.status !== 'Resolved' && !detailComplaint.mergedIntoId && (
                              <button
                                type="button"
                                disabled={selectedDupIds.length === 0 || merging}
                                onClick={handleMergeDuplicates}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                              >
                                {merging ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <GitMerge className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {lang === 'hi'
                                    ? `चयनित को #${detailComplaint.referenceNo} में विलय करें (${selectedDupIds.length})`
                                    : `Merge Selected into #${detailComplaint.referenceNo} (${selectedDupIds.length})`}
                                </span>
                              </button>
                            )}
                          </div>

                          {mergeError && (
                            <div className="p-2.5 rounded bg-error-container/50 border border-error/30 text-xs text-on-error-container">
                              {mergeError}
                            </div>
                          )}
                          {mergeSuccess && (
                            <div className="p-2.5 rounded bg-primary/10 border border-primary/25 text-xs font-semibold text-primary">
                              {mergeSuccess}
                            </div>
                          )}

                          <div className="space-y-2">
                            {duplicatePeers.map((peer) => {
                              const canSelect =
                                detailComplaint.status !== 'Resolved' &&
                                !detailComplaint.mergedIntoId &&
                                peer.status !== 'Resolved' &&
                                !peer.mergedIntoId;
                              const checked = selectedDupIds.includes(peer.id);
                              return (
                                <label
                                  key={peer.id}
                                  className={`p-3 rounded-lg bg-surface-container-lowest border border-outline-variant/60 flex items-start gap-2.5 text-xs ${
                                    canSelect ? 'cursor-pointer hover:bg-surface-container/40' : 'opacity-80'
                                  }`}
                                >
                                  {canSelect && (
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setSelectedDupIds((prev) =>
                                          prev.includes(peer.id)
                                            ? prev.filter((id) => id !== peer.id)
                                            : [...prev, peer.id]
                                        )
                                      }
                                      className="mt-0.5 rounded border-outline-variant text-primary focus:ring-primary"
                                    />
                                  )}
                                  <div className="flex-1 min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-mono font-bold text-primary">
                                        #{peer.referenceNo}
                                      </span>
                                      <div className="flex items-center gap-2">
                                        {peer.distanceMeters !== null && (
                                          <span className="text-[11px] font-semibold text-secondary tabular-nums">
                                            {peer.distanceMeters}m · {peer.similarityPercent}%
                                          </span>
                                        )}
                                        <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-semibold">
                                          {STATUS_LABELS[peer.status]?.[lang] ?? peer.status}
                                        </span>
                                        {peer.mergedIntoId && (
                                          <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold">
                                            {lang === 'hi' ? 'विलयित' : 'Merged'}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <div className="font-semibold text-on-surface truncate">
                                      {peer.title}
                                    </div>
                                    <div className="text-[11px] text-on-surface-variant flex items-center justify-between">
                                      <span>{peer.generalArea}</span>
                                      <span className="tabular-nums">
                                        {peer.upvotesCount}{' '}
                                        {lang === 'hi' ? 'समर्थन' : 'supporters'}
                                      </span>
                                    </div>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Citizen Reopen Reason / Feedback if present */}
                      {detailComplaint.reopenReason && (
                        <div className="p-3.5 rounded-lg bg-error-container/30 border border-error/30 text-xs space-y-1">
                          <div className="font-bold text-error">
                            {lang === 'hi' ? 'नागरिक द्वारा पुनः खोलने का कारण:' : 'Citizen Reopen Reason:'}
                          </div>
                          <p className="text-on-surface">{detailComplaint.reopenReason}</p>
                        </div>
                      )}

                      {/* Photo + Location */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-primary flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'नागरिक स्थान' : 'Reported Location'}</span>
                          </div>
                          <p className="text-xs text-on-surface-variant">
                            {detailComplaint.locationText || detailComplaint.generalArea}
                          </p>
                          {detailComplaint.lat !== null && detailComplaint.lng !== null && (
                            <CivicLeafletMap
                              mode="view"
                              lat={detailComplaint.lat}
                              lng={detailComplaint.lng}
                              lang={lang}
                              heightClass="h-44"
                            />
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-primary">
                            {lang === 'hi' ? 'नागरिक साक्ष्य फोटो' : 'Citizen Evidence Photo'}
                          </div>
                          {detailComplaint.hasPhoto && !photoError ? (
                            <img
                              src={`/api/complaints/${encodeURIComponent(detailComplaint.id)}/photo`}
                              alt={detailComplaint.title}
                              onError={() => setPhotoError(true)}
                              className="w-full h-44 object-cover rounded-lg border border-outline-variant/60"
                            />
                          ) : (
                            <div className="w-full h-44 rounded-lg border border-dashed border-outline-variant bg-surface-container-low flex items-center justify-center text-xs text-on-surface-variant p-4 text-center">
                              {lang === 'hi' ? 'कोई फोटो उपलब्ध नहीं है।' : 'No photo uploaded.'}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Admin Action Form */}
                      <form
                        onSubmit={handleAdminUpdate}
                        className="p-4 sm:p-5 rounded-lg bg-surface-container-low border border-outline-variant/50 space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-sm font-bold text-primary flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4" />
                            <span>
                              {lang === 'hi'
                                ? 'विभागीय आवंटन एवं स्थिति नियंत्रण'
                                : 'Department Routing & Status Transition'}
                            </span>
                          </h3>
                          <span className="text-[11px] text-outline">
                            {lang === 'hi'
                              ? 'केवल अनुमत स्थिति परिवर्तन सक्रिय'
                              : 'Strict status rules enforced'}
                          </span>
                        </div>

                        {saveError && (
                          <div className="p-3 rounded bg-error-container/50 border border-error/30 flex items-start gap-2 text-xs text-on-error-container">
                            <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                            <span>{saveError}</span>
                          </div>
                        )}
                        {saveSuccess && (
                          <div className="p-3 rounded bg-primary/10 border border-primary/25 flex items-center gap-2 text-xs text-primary font-semibold">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{saveSuccess}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-primary mb-1">
                              {t.trackPage.category}
                            </label>
                            <select
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value)}
                              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary"
                            >
                              {CIVIC_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {labelFor(CATEGORY_LABELS, c, lang)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-primary mb-1">
                              {t.trackPage.department}
                            </label>
                            <select
                              value={editDepartment}
                              disabled={isOfficer}
                              onChange={(e) => setEditDepartment(e.target.value)}
                              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary disabled:bg-surface-container disabled:text-on-surface-variant"
                            >
                              {CIVIC_DEPARTMENTS.map((d) => (
                                <option key={d} value={d}>
                                  {labelFor(DEPARTMENT_LABELS, d, lang)}
                                </option>
                              ))}
                            </select>
                            {isOfficer && (
                              <p className="text-[10px] text-outline mt-1">
                                {lang === 'hi'
                                  ? 'अन्य विभाग में स्थानांतरण केवल सुपर एडमिन कर सकते हैं।'
                                  : 'Only a Super Admin can reassign to another department.'}
                              </p>
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-primary mb-1">
                              {t.trackPage.priority}
                            </label>
                            <select
                              value={editPriority}
                              onChange={(e) => setEditPriority(e.target.value)}
                              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary"
                            >
                              {CIVIC_PRIORITIES.map((p) => (
                                <option key={p} value={p}>
                                  {labelFor(PRIORITY_LABELS, p, lang)}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-primary mb-1">
                              {lang === 'hi' ? 'स्थिति (केवल अनुमत चरण)' : 'Status (Allowed Transitions Only)'}
                            </label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant/70 text-xs font-semibold focus:outline-none focus:border-primary"
                            >
                              {allowedNextStatuses.map((s) => (
                                <option key={s} value={s}>
                                  {STATUS_LABELS[s]?.[lang] ?? s}
                                  {s !== detailComplaint.status
                                    ? lang === 'hi'
                                      ? ' (अगला चरण)'
                                      : ' (Next Stage)'
                                    : lang === 'hi'
                                    ? ' (वर्तमान)'
                                    : ' (Current)'}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-primary mb-1">
                            {t.trackPage.assignedTo}
                          </label>
                          <input
                            type="text"
                            value={editAssignedTo}
                            onChange={(e) => setEditAssignedTo(e.target.value)}
                            placeholder={
                              lang === 'hi'
                                ? 'जैसे कनिष्ठ अभियंता आर. नायर (वार्ड 42)'
                                : 'e.g. AE S. Patil (Water Supply Sub-Division)'
                            }
                            className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-primary mb-1">
                              {lang === 'hi'
                                ? 'सार्वजनिक टिप्पणी (नागरिक को दिखाई देगी)'
                                : 'Public Note (Visible to Citizen)'}
                            </label>
                            <textarea
                              rows={2}
                              value={publicNote}
                              onChange={(e) => setPublicNote(e.target.value)}
                              placeholder={
                                lang === 'hi'
                                  ? 'नागरिक को दिखने वाला अद्यतन...'
                                  : 'Citizen-facing milestone note...'
                              }
                              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-error mb-1 flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              <span>
                                {lang === 'hi'
                                  ? 'आंतरिक टिप्पणी (नागरिक को कभी नहीं दिखेगी)'
                                  : 'Internal Officer Note (Never Visible to Citizen)'}
                              </span>
                            </label>
                            <textarea
                              rows={2}
                              value={internalNote}
                              onChange={(e) => setInternalNote(e.target.value)}
                              placeholder={
                                lang === 'hi'
                                  ? 'केवल विभागीय जांच के लिए आंतरिक नोट...'
                                  : 'Internal inspection or coordination note...'
                              }
                              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-error/40 text-xs focus:outline-none focus:border-error"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-primary mb-1">
                            {lang === 'hi'
                              ? 'समाधान विवरण (समाधान करते समय अनिवार्य)'
                              : 'Resolution Notes (Required when marking Resolved)'}
                          </label>
                          <textarea
                            rows={2}
                            value={resolutionNotes}
                            onChange={(e) => setResolutionNotes(e.target.value)}
                            placeholder={
                              lang === 'hi'
                                ? 'किए गए कार्य और सत्यापन का सारांश लिखें...'
                                : 'Summarize corrective action completed...'
                            }
                            className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary"
                          />
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                          >
                            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                            <span>
                              {saving
                                ? lang === 'hi'
                                  ? 'सहेजा जा रहा है...'
                                  : 'Saving...'
                                : lang === 'hi'
                                ? 'परिवर्तन सहेजें और लॉग करें'
                                : 'Save Changes & Log Audit'}
                            </span>
                          </button>
                        </div>
                      </form>

                      {/* Audit Log */}
                      <div className="space-y-3 pt-2 border-t border-outline-variant/40">
                        <h3 className="font-display text-sm font-bold text-primary flex items-center gap-2">
                          <History className="w-4 h-4" />
                          <span>
                            {lang === 'hi'
                              ? 'पूर्ण प्रशासनिक ऑडिट लॉग'
                              : 'Full Administrative Audit Log'}
                          </span>
                        </h3>

                        <div className="space-y-2.5">
                          {auditLog.map((evt) => (
                            <div
                              key={evt.id}
                              className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="font-semibold text-primary">
                                  {evt.actorName} ({evt.actorRole}) ·{' '}
                                  <span className="text-secondary">{evt.auditSummary}</span>
                                </div>
                                <span className="text-[11px] text-outline tabular-nums">
                                  {formatDate(evt.createdAt)}
                                </span>
                              </div>
                              {evt.publicNote && (
                                <div className="text-on-surface-variant">
                                  <strong className="text-primary">Public:</strong> {evt.publicNote}
                                </div>
                              )}
                              {evt.internalNote && (
                                <div className="p-2 rounded bg-error-container/25 border border-error/25 text-on-surface">
                                  <strong className="text-error">Internal Only:</strong>{' '}
                                  {evt.internalNote}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ANALYTICS PANEL */}
        {tab === 'analytics' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-primary">
                  {lang === 'hi' ? 'विभाग विश्लेषिकी डैशबोर्ड' : 'Department Grievance Analytics'}
                </h1>
                <p className="text-sm text-on-surface-variant">
                  {lang === 'hi'
                    ? 'डेटाबेस में दर्ज वास्तविक शिकायतों से लाइव गणना।'
                    : 'Computed dynamically from real stored SQLite complaint records.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  loadAnalytics();
                  loadAreaMap();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'ताज़ा करें' : 'Refresh'}</span>
              </button>
            </div>

            {analyticsError && (
              <div className="p-4 rounded-lg bg-error-container/40 border border-error/30 text-sm text-on-error-container">
                {analyticsError}
              </div>
            )}

            {analyticsLoading || !analytics ? (
              <div className="p-12 bg-surface-container-low rounded-lg border border-outline-variant/40 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                <span>{lang === 'hi' ? 'विश्लेषिकी लोड हो रही है...' : 'Calculating analytics...'}</span>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-5 rounded-lg bg-surface-container-low border border-outline-variant/50">
                    <div className="text-xs font-semibold uppercase tracking-wider text-outline">
                      {lang === 'hi' ? 'कुल शिकायतें' : 'Total Recorded Complaints'}
                    </div>
                    <div className="font-display text-3xl font-bold text-primary mt-1 tabular-nums">
                      {analytics.totalComplaints}
                    </div>
                  </div>
                  <div className="p-5 rounded-lg bg-surface-container-low border border-outline-variant/50">
                    <div className="text-xs font-semibold uppercase tracking-wider text-outline">
                      {lang === 'hi' ? 'सुलझाए गए मामले' : 'Resolved Complaints'}
                    </div>
                    <div className="font-display text-3xl font-bold text-primary mt-1 tabular-nums">
                      {analytics.resolvedCount}
                    </div>
                  </div>
                  <div className="p-5 rounded-lg bg-surface-container-low border border-outline-variant/50">
                    <div className="text-xs font-semibold uppercase tracking-wider text-outline">
                      {lang === 'hi' ? 'औसत समाधान समय' : 'Average Resolution Time'}
                    </div>
                    <div className="font-display text-3xl font-bold text-primary mt-1 tabular-nums">
                      {analytics.averageResolutionHours !== null
                        ? `${analytics.averageResolutionHours} hrs`
                        : '—'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    {
                      title: lang === 'hi' ? 'स्थिति के अनुसार' : 'By Status',
                      data: analytics.byStatus,
                      map: STATUS_LABELS,
                    },
                    {
                      title: lang === 'hi' ? 'श्रेणी के अनुसार' : 'By Category',
                      data: analytics.byCategory,
                      map: CATEGORY_LABELS,
                    },
                    {
                      title: lang === 'hi' ? 'विभाग के अनुसार' : 'By Department',
                      data: analytics.byDepartment,
                      map: DEPARTMENT_LABELS,
                    },
                  ].map((panel) => {
                    const entries = Object.entries(panel.data);
                    return (
                      <section
                        key={panel.title}
                        className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 space-y-4"
                      >
                        <h2 className="font-display text-base font-bold text-primary flex items-center gap-2">
                          <FileText className="w-4 h-4" />
                          <span>{panel.title}</span>
                        </h2>
                        {entries.length === 0 ? (
                          <p className="text-xs text-on-surface-variant">No data recorded.</p>
                        ) : (
                          <div className="space-y-3">
                            {entries.map(([key, count]) => {
                              const pct =
                                analytics.totalComplaints > 0
                                  ? Math.round((count / analytics.totalComplaints) * 100)
                                  : 0;
                              const label = labelFor(
                                panel.map as Record<
                                  string,
                                  Partial<Record<Language, string>> & { en: string }
                                >,
                                key,
                                lang
                              );
                              return (
                                <div key={key} className="space-y-1 text-xs">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-on-surface truncate">
                                      {label}
                                    </span>
                                    <span className="font-bold text-primary tabular-nums shrink-0">
                                      {count} ({pct}%)
                                    </span>
                                  </div>
                                  <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                                    <div
                                      className="h-full bg-primary rounded-full"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Area-wise Complaints Map */}
            {(() => {
              const am = t.areaMap;
              const areas: CivicAreaSummary[] = areaMapData?.areas || [];
              const visibleCategories: string[] = isOfficer
                ? areaMapData?.availableCategories || []
                : Array.from(
                    new Set([...CIVIC_CATEGORIES, ...(areaMapData?.availableCategories || [])])
                  );

              return (
                <section
                  aria-label={am.title}
                  className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-primary flex items-center gap-2">
                        <MapPin className="w-4 h-4 shrink-0" />
                        <span>{am.title}</span>
                      </h2>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        {isOfficer ? am.subtitleDept : am.subtitleAll}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <label htmlFor="area-map-status-filter" className="text-xs font-semibold text-on-surface-variant">
                        {am.statusFilterLabel}:
                      </label>
                      <select
                        id="area-map-status-filter"
                        value={areaFilterStatus}
                        onChange={(e) => {
                          setAreaFocusCoords(null);
                          setAreaFilterStatus(e.target.value);
                        }}
                        className="px-2.5 py-1.5 rounded-md bg-surface-container-low border border-outline-variant text-xs font-medium text-on-surface focus:outline-none focus:border-primary"
                      >
                        <option value="All">{am.allStatuses}</option>
                        {COMPLAINT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {STATUS_LABELS[st]?.[lang] ?? st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Category Filter Chips (Officer scoped to department categories) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAreaFocusCoords(null);
                        setAreaFilterCategory('All');
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                        areaFilterCategory === 'All'
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-low text-on-surface border-outline-variant/70 hover:bg-surface-container'
                      }`}
                    >
                      <span>{am.allCategories}</span>
                    </button>

                    {visibleCategories.map((cat) => {
                      const visual = getCategoryVisual(cat);
                      const Icon = visual.icon;
                      const active = areaFilterCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setAreaFocusCoords(null);
                            setAreaFilterCategory((prev) => (prev === cat ? 'All' : cat));
                          }}
                          style={
                            active
                              ? { backgroundColor: visual.color, borderColor: visual.color, color: '#ffffff' }
                              : { borderColor: `${visual.color}55` }
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'shadow-xs'
                              : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: active ? '#ffffff' : visual.color }}
                          />
                          <Icon
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: active ? '#ffffff' : visual.color }}
                          />
                          <span>{labelFor(CATEGORY_LABELS, cat, lang)}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Error Banner */}
                  {areaMapError && (
                    <div className="p-3 rounded-lg bg-error-container/40 border border-error/30 flex flex-wrap items-center justify-between gap-3 text-xs text-on-error-container">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{areaMapError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={loadAreaMap}
                        className="px-3 py-1 rounded-md bg-error text-on-error font-semibold cursor-pointer"
                      >
                        {am.retryBtn}
                      </button>
                    </div>
                  )}

                  {/* Map + Ranked Areas List (Map first on mobile, side-by-side on desktop) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="order-1 lg:col-span-8 space-y-3">
                      <div className="relative">
                        <CivicLeafletMap
                          mode="areas"
                          areas={areas}
                          selectedCategory={areaFilterCategory}
                          focusCoords={areaFocusCoords}
                          lang={lang}
                          heightClass="h-[360px] sm:h-[420px]"
                        />
                        {areaMapLoading && (
                          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-surface/75 backdrop-blur-[1px]">
                            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary shadow-sm">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>{am.loadingText}</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {!areaMapLoading && !areaMapError && areas.length === 0 && (
                        <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs text-on-surface-variant flex items-start gap-2">
                          <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                          <div>
                            <div className="font-semibold text-on-surface">{am.emptyTitle}</div>
                            <div>{am.emptyBody}</div>
                          </div>
                        </div>
                      )}

                      {/* Category Legend */}
                      {visibleCategories.length > 0 && (
                        <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/50">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-outline mb-2">
                            {am.legendTitle}
                          </div>
                          <div className="flex flex-wrap gap-x-4 gap-y-2">
                            {visibleCategories.map((cat) => {
                              const visual = getCategoryVisual(cat);
                              const Icon = visual.icon;
                              return (
                                <div key={cat} className="inline-flex items-center gap-1.5 text-xs text-on-surface">
                                  <span
                                    className="w-3 h-3 rounded-xs shrink-0 border border-white shadow-2xs"
                                    style={{ backgroundColor: visual.color }}
                                  />
                                  <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: visual.color }} />
                                  <span>{labelFor(CATEGORY_LABELS, cat, lang)}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Ranked Area List */}
                    <div className="order-2 lg:col-span-4 rounded-lg border border-outline-variant/60 bg-surface-container-low overflow-hidden">
                      <div className="px-4 py-3 border-b border-outline-variant/50 bg-surface-container flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm font-bold text-primary">
                            {am.rankedListTitle}
                          </h3>
                          <p className="text-[11px] text-on-surface-variant">{am.rankedListSubtitle}</p>
                        </div>
                        <span className="text-xs font-bold text-primary tabular-nums">
                          {areas.length} {am.areasCountSuffix}
                        </span>
                      </div>

                      {areaMapLoading && !areaMapData ? (
                        <div className="p-6 flex items-center justify-center gap-2 text-xs text-on-surface-variant">
                          <Loader2 className="w-4 h-4 animate-spin text-primary" />
                          <span>{am.loadingText}</span>
                        </div>
                      ) : areas.length === 0 ? (
                        <div className="p-6 text-center text-xs text-on-surface-variant space-y-1">
                          <p className="font-semibold text-on-surface">{am.emptyTitle}</p>
                          <p>{am.emptyBody}</p>
                        </div>
                      ) : (
                        <div className="divide-y divide-outline-variant/40 max-h-[450px] overflow-y-auto">
                          {areas.map((area, idx) => {
                            const isSelected = areaFocusCoords?.areaKey === area.areaKey;
                            return (
                              <button
                                key={area.areaKey}
                                type="button"
                                onClick={() =>
                                  setAreaFocusCoords({
                                    lat: area.lat,
                                    lng: area.lng,
                                    zoom: 14,
                                    areaKey: area.areaKey,
                                    seq: Date.now(),
                                  })
                                }
                                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer space-y-1.5 ${
                                  isSelected
                                    ? 'bg-primary/10 border-l-4 border-l-primary'
                                    : 'hover:bg-surface-container'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-primary truncate">
                                      #{idx + 1} · {area.area}
                                    </div>
                                    <div className="text-[11px] text-on-surface-variant tabular-nums">
                                      {area.lat.toFixed(3)}, {area.lng.toFixed(3)}
                                    </div>
                                  </div>
                                  <span className="shrink-0 px-2 py-0.5 rounded bg-primary/10 text-primary text-xs font-bold tabular-nums">
                                    {area.openCount} {am.openLabel}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums">
                                  <span
                                    className={
                                      area.overdueCount > 0
                                        ? 'font-semibold text-error'
                                        : 'text-on-surface-variant'
                                    }
                                  >
                                    {am.overdueLabel}: {area.overdueCount}
                                  </span>
                                  <span className="text-on-surface-variant">
                                    {am.resolvedLabel}: {area.resolvedCount}
                                  </span>
                                  <span className="text-outline">
                                    {am.totalLabel}: {area.totalCount}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              );
            })()}
          </div>
        )}

        {/* TAB 3: SUPER ADMIN OFFICER MANAGEMENT (/admin/officers) */}
        {tab === 'officers' && isSuperAdmin && <OfficerManagementPanel />}
      </main>
    </div>
  );
}
