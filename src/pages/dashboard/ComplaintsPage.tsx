import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  ImagePlus,
  Loader2,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
  ThumbsUp,
  Upload,
  X,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { STATUS_LABELS } from '../../i18n/translations';
import {
  CATEGORY_LABELS,
  CIVIC_CATEGORIES,
  CIVIC_DEPARTMENTS,
  CIVIC_PRIORITIES,
  COMPLAINT_STATUSES,
  DEPARTMENT_LABELS,
  PRIORITY_LABELS,
  labelFor,
  statusBadgeClass,
} from '../../constants/civic';
import { computeSlaState, getSlaHoursForCategory } from '../../../shared/civicSla';
import { CivicLeafletMap } from '../../components/CivicLeafletMap';
import { VoiceMicButton } from '../../components/VoiceControls';
import { downloadComplaintPdf } from '../../utils/pdfExport';
import type {
  CitizenTimelineEvent,
  CivicMapHotspot,
  CivicMapPin,
  ComplaintRecord,
  ComplaintStatus,
  DuplicateComplaintCandidate,
} from '../../types';

interface ComplaintsPageProps {
  complaints: ComplaintRecord[];
  loading: boolean;
  onRefreshDashboard: () => Promise<void> | void;
  initialComplaintId?: string | null;
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png']);

export function ComplaintsPage({
  complaints,
  loading,
  onRefreshDashboard,
  initialComplaintId = null,
}: ComplaintsPageProps) {
  const { lang, t } = useLanguage();
  const { authFetch } = useAuth();

  const [tab, setTab] = useState<'list' | 'file' | 'map'>('list');

  // List & Detail State
  const [statusFilter, setStatusFilter] = useState<'All' | ComplaintStatus>('All');
  const [selectedId, setSelectedId] = useState<string | null>(initialComplaintId);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailComplaint, setDetailComplaint] = useState<ComplaintRecord | null>(null);
  const [detailTimeline, setDetailTimeline] = useState<CitizenTimelineEvent[]>([]);
  const [photoLoadError, setPhotoLoadError] = useState(false);

  // Feedback & Reopen state
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [showReopenBox, setShowReopenBox] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenSubmitting, setReopenSubmitting] = useState(false);
  const [reopenError, setReopenError] = useState<string | null>(null);

  // File Complaint State
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [locationText, setLocationText] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(CIVIC_CATEGORIES[0]);
  const [department, setDepartment] = useState<string>(CIVIC_DEPARTMENTS[0]);
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Urgent'>('Medium');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiBanner, setAiBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdComplaint, setCreatedComplaint] = useState<ComplaintRecord | null>(null);

  // Duplicate Detection & Upvote State
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateComplaintCandidate[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [duplicateActionMsg, setDuplicateActionMsg] = useState<string | null>(null);
  const [duplicateConfirmedNew, setDuplicateConfirmedNew] = useState(false);
  const [upvotingId, setUpvotingId] = useState<string | null>(null);

  // Live clock for SLA countdowns
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Civic Map State
  const [mapCategory, setMapCategory] = useState<string>('All');
  const [mapStatus, setMapStatus] = useState<string>('All');
  const [mapPins, setMapPins] = useState<CivicMapPin[]>([]);
  const [mapHotspots, setMapHotspots] = useState<CivicMapHotspot[]>([]);
  const [showHeatLayer, setShowHeatLayer] = useState(false);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; zoom?: number } | null>(
    null
  );
  const [mapLoading, setMapLoading] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  // Clean up object URL on unmount/change
  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  // Sync selection when navigated with an explicit complaint id
  useEffect(() => {
    if (initialComplaintId) {
      setSelectedId(initialComplaintId);
      setTab('list');
    }
  }, [initialComplaintId]);

  // Default select first complaint if none selected
  useEffect(() => {
    if (!selectedId && !initialComplaintId && complaints.length > 0) {
      setSelectedId(complaints[0].id);
    }
  }, [complaints, selectedId, initialComplaintId]);

  const loadComplaintDetail = useCallback(
    async (id: string, silent = false) => {
      if (!silent) {
        setDetailLoading(true);
        setDetailError(null);
      }
      setPhotoLoadError(false);
      try {
        const res = await authFetch(`/api/complaints/${encodeURIComponent(id)}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load complaint details.');
        }
        setDetailComplaint(data.complaint);
        setDetailTimeline(data.timeline || []);
      } catch (err) {
        if (!silent) {
          setDetailError(err instanceof Error ? err.message : 'Unable to fetch details.');
        }
      } finally {
        if (!silent) setDetailLoading(false);
      }
    },
    [authFetch]
  );

  useEffect(() => {
    if (tab === 'list' && selectedId) {
      loadComplaintDetail(selectedId);
    }
  }, [tab, selectedId, loadComplaintDetail]);

  // Poll every 10 seconds for live status updates without manual refresh
  useEffect(() => {
    if (tab !== 'list') return;
    const timer = window.setInterval(() => {
      onRefreshDashboard();
      if (selectedId) {
        loadComplaintDetail(selectedId, true);
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, [tab, selectedId, onRefreshDashboard, loadComplaintDetail]);

  const loadMapPins = useCallback(async () => {
    setMapLoading(true);
    setMapError(null);
    setFocusCoords(null);
    try {
      const params = new URLSearchParams();
      if (mapCategory !== 'All') params.set('category', mapCategory);
      if (mapStatus !== 'All') params.set('status', mapStatus);
      const res = await fetch(`/api/complaints/map?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load civic map pins.');
      setMapPins(data.pins || []);
      setMapHotspots(data.hotspots || []);
    } catch (err) {
      setMapError(err instanceof Error ? err.message : 'Unable to load map pins.');
    } finally {
      setMapLoading(false);
    }
  }, [mapCategory, mapStatus]);

  useEffect(() => {
    if (tab === 'map') {
      loadMapPins();
    }
  }, [tab, loadMapPins]);

  // Debounced nearby duplicate complaint check while filing
  useEffect(() => {
    if (tab !== 'file') return;
    if (lat === null || lng === null || `${title} ${description}`.trim().length < 4) {
      setDuplicateMatches([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      setCheckingDuplicates(true);
      try {
        const res = await authFetch('/api/complaints/check-duplicates', {
          method: 'POST',
          body: JSON.stringify({
            category,
            title: title.trim(),
            description: description.trim(),
            lat,
            lng,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setDuplicateMatches(Array.isArray(data.matches) ? data.matches : []);
          setDuplicateConfirmedNew(false);
        }
      } catch {
        // silent background duplicate hint
      } finally {
        setCheckingDuplicates(false);
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [tab, category, title, description, lat, lng, authFetch]);

  const handleToggleUpvote = async (complaintId: string, fromDuplicatePanel = false) => {
    setUpvotingId(complaintId);
    setDuplicateActionMsg(null);
    try {
      const res = await authFetch(`/api/complaints/${encodeURIComponent(complaintId)}/upvote`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update support.');

      if (fromDuplicatePanel) {
        setDuplicateMatches((prev) =>
          prev.map((m) =>
            m.id === complaintId
              ? { ...m, upvotesCount: data.upvotesCount, userHasUpvoted: data.userHasUpvoted }
              : m
          )
        );
        setDuplicateActionMsg(
          data.userHasUpvoted
            ? lang === 'hi'
              ? 'आपने मौजूदा शिकायत का समर्थन (+1) दर्ज कर दिया है। नई डुप्लीकेट शिकायत दर्ज करने की आवश्यकता नहीं है।'
              : 'You supported the existing complaint (+1). No duplicate filing needed!'
            : lang === 'hi'
            ? 'समर्थन वापस लिया गया।'
            : 'Support removed.'
        );
      }
      if (detailComplaint?.id === complaintId) {
        setDetailComplaint((prev) =>
          prev
            ? {
                ...prev,
                upvotesCount: data.upvotesCount,
                userHasUpvoted: data.userHasUpvoted,
              }
            : prev
        );
      }
      await onRefreshDashboard();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to update support.');
    } finally {
      setUpvotingId(null);
    }
  };

  const handlePhotoChange = (file: File | null) => {
    setPhotoError(null);
    if (!file) {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      setPhotoFile(null);
      setPhotoPreviewUrl(null);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setPhotoError(
        lang === 'hi'
          ? 'केवल JPG या PNG फोटो (अधिकतम 5 MB) अपलोड करें।'
          : 'Please upload a valid JPG or PNG photo only.'
      );
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError(
        lang === 'hi'
          ? 'फोटो का आकार 5 MB से कम होना चाहिए।'
          : 'Photo size exceeds the 5 MB limit.'
      );
      return;
    }
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const handleAiSuggest = async () => {
    setAiBanner(null);
    if (!photoFile && description.trim().length < 5) {
      setAiBanner({
        type: 'error',
        text:
          lang === 'hi'
            ? 'AI सुझाव प्राप्त करने के लिए कृपया एक फोटो अपलोड करें या कम से कम 5 अक्षरों का विवरण लिखें।'
            : 'Please upload a photo or write a short description (5+ characters) before asking for AI suggestions.',
      });
      return;
    }

    setAiLoading(true);
    try {
      const form = new FormData();
      if (photoFile) form.append('photo', photoFile);
      form.append('description', description.trim());
      form.append('locationText', locationText.trim());
      form.append('language', lang);

      const res = await authFetch('/api/ai/suggest-complaint', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI classification failed.');
      }

      const s = data.suggestion;
      if (s.category && CIVIC_CATEGORIES.includes(s.category)) setCategory(s.category);
      if (s.department && CIVIC_DEPARTMENTS.includes(s.department)) setDepartment(s.department);
      if (s.priority && CIVIC_PRIORITIES.includes(s.priority)) setPriority(s.priority);
      if (s.title) setTitle(s.title);
      if (s.description) setDescription(s.description);

      setAiBanner({
        type: 'success',
        text:
          lang === 'hi'
            ? `AI सुझाव, उपयोग से पहले सत्यापित करें — कृपया सबमिट करने से पहले सभी फ़ील्ड की समीक्षा और आवश्यकता अनुसार संपादन करें। (${s.reasoning || ''})`
            : `AI suggestion, verify before use — please review and edit any fields before submitting. (${s.reasoning || ''})`,
      });
    } catch (err) {
      setAiBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : lang === 'hi'
            ? 'AI सुझाव उपलब्ध नहीं हो सका। आप नीचे विवरण स्वयं भरकर सबमिट कर सकते हैं।'
            : 'AI suggestion unavailable. You can fill in the fields below manually and submit.',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setCreatedComplaint(null);

    if (title.trim().length < 4) {
      setSubmitError(
        lang === 'hi'
          ? 'कृपया कम से कम 4 अक्षरों का स्पष्ट शीर्षक दर्ज करें।'
          : 'Please enter a clear complaint title (at least 4 characters).'
      );
      return;
    }
    if (description.trim().length < 10) {
      setSubmitError(
        lang === 'hi'
          ? 'कृपया कम से कम 10 अक्षरों का स्पष्ट विवरण लिखें।'
          : 'Please enter a clear complaint description (at least 10 characters).'
      );
      return;
    }
    if (locationText.trim().length < 3 && (lat === null || lng === null)) {
      setSubmitError(
        lang === 'hi'
          ? 'कृपया मानचित्र पर पिन लगाएं या पता दर्ज करें।'
          : 'Please drop a pin on the map or enter a street/ward address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      // Ensure duplicate check runs on submit if not yet acknowledged
      if (lat !== null && lng !== null && !duplicateConfirmedNew) {
        const dupRes = await authFetch('/api/complaints/check-duplicates', {
          method: 'POST',
          body: JSON.stringify({
            category,
            title: title.trim(),
            description: description.trim(),
            lat,
            lng,
          }),
        });
        if (dupRes.ok) {
          const dupData = await dupRes.json();
          const matches: DuplicateComplaintCandidate[] = Array.isArray(dupData.matches)
            ? dupData.matches
            : [];
          if (matches.length > 0) {
            setDuplicateMatches(matches);
            setSubmitting(false);
            return;
          }
        }
      }

      const form = new FormData();
      if (photoFile) form.append('photo', photoFile);
      form.append('title', title.trim());
      form.append('description', description.trim());
      form.append('category', category);
      form.append('department', department);
      form.append('priority', priority);
      form.append('locationText', locationText.trim());
      if (lat !== null) form.append('lat', String(lat));
      if (lng !== null) form.append('lng', String(lng));

      const res = await authFetch('/api/complaints', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit complaint.');
      }

      setCreatedComplaint(data.complaint);
      // Reset form cleanly
      setTitle('');
      setDescription('');
      setLocationText('');
      setLat(null);
      setLng(null);
      handlePhotoChange(null);
      setAiBanner(null);
      setDuplicateMatches([]);
      setDuplicateConfirmedNew(false);
      setDuplicateActionMsg(null);

      await onRefreshDashboard();
      setSelectedId(data.complaint.id);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailComplaint) return;
    setFeedbackSubmitting(true);
    setFeedbackMessage(null);
    try {
      const res = await authFetch(`/api/complaints/${encodeURIComponent(detailComplaint.id)}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ rating: feedbackRating, comment: feedbackComment.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save feedback.');
      setFeedbackMessage(
        lang === 'hi' ? 'आपकी प्रतिक्रिया सहेज ली गई है। धन्यवाद।' : 'Feedback submitted. Thank you.'
      );
      await loadComplaintDetail(detailComplaint.id, true);
      await onRefreshDashboard();
    } catch (err) {
      setFeedbackMessage(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const handleReopenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailComplaint) return;
    setReopenError(null);
    if (reopenReason.trim().length < 5) {
      setReopenError(
        lang === 'hi'
          ? 'कृपया पुनः खोलने का कारण (कम से कम 5 अक्षर) लिखें।'
          : 'Please explain why this complaint needs to be reopened (at least 5 characters).'
      );
      return;
    }

    setReopenSubmitting(true);
    try {
      const res = await authFetch(`/api/complaints/${encodeURIComponent(detailComplaint.id)}/reopen`, {
        method: 'POST',
        body: JSON.stringify({ reason: reopenReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reopen complaint.');
      setShowReopenBox(false);
      setReopenReason('');
      await loadComplaintDetail(detailComplaint.id, true);
      await onRefreshDashboard();
    } catch (err) {
      setReopenError(err instanceof Error ? err.message : 'Unable to reopen complaint.');
    } finally {
      setReopenSubmitting(false);
    }
  };

  const filteredList = complaints.filter((c) =>
    statusFilter === 'All' ? true : c.status === statusFilter
  );

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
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

  return (
    <div className="space-y-6">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary">
            {t.dashboard.navItems.complaints}
          </h1>
          <p className="text-sm text-on-surface-variant mt-0.5">
            {lang === 'hi'
              ? 'नागरिक समस्याएं दर्ज करें, फोटो और मानचित्र पिन जोड़ें, और लाइव स्थिति समयरेखा देखें।'
              : 'Register civic issues with photo & map location, track real-time milestone updates, and view the neighborhood civic map.'}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-outline-variant/70 bg-surface-container-low p-1 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`px-3.5 py-2 rounded-md cursor-pointer transition-colors ${
              tab === 'list' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {lang === 'hi' ? `मेरी शिकायतें (${complaints.length})` : `My Complaints (${complaints.length})`}
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('file');
              setCreatedComplaint(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md cursor-pointer transition-colors ${
              tab === 'file' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'शिकायत दर्ज करें' : 'File Complaint'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('map')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md cursor-pointer transition-colors ${
              tab === 'map' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'नागरिक मानचित्र' : 'Civic Map'}</span>
          </button>
        </div>
      </div>

      {/* TAB 1: MY COMPLAINTS & DETAIL */}
      {tab === 'list' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-low p-3 rounded-lg border border-outline-variant/40">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['All', ...COMPLAINT_STATUSES] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    statusFilter === st
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-lowest border border-outline-variant/60 text-on-surface-variant hover:text-primary'
                  }`}
                >
                  {st === 'All'
                    ? lang === 'hi'
                      ? 'सभी'
                      : 'All'
                    : STATUS_LABELS[st]?.[lang] ?? st}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs text-outline">
              <span>
                {lang === 'hi' ? 'हर 10 सेकंड में स्वतः अद्यतन' : 'Auto-refreshes every 10s'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onRefreshDashboard();
                  if (selectedId) loadComplaintDetail(selectedId);
                }}
                className="p-1.5 rounded border border-outline-variant/60 bg-surface-container-lowest text-primary hover:bg-surface-container cursor-pointer"
                aria-label="Refresh complaints"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/40 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>{t.dashboard.loadingText}</span>
            </div>
          ) : filteredList.length === 0 ? (
            <div className="p-10 bg-surface-container-low rounded-lg border border-outline-variant/40 text-center space-y-3">
              <p className="font-display text-base font-bold text-primary">
                {complaints.length === 0
                  ? t.dashboard.emptyComplaintsTitle
                  : lang === 'hi'
                  ? 'इस स्थिति में कोई शिकायत नहीं मिली'
                  : 'No complaints match this status filter'}
              </p>
              <p className="text-sm text-on-surface-variant max-w-md mx-auto">
                {t.dashboard.emptyComplaintsBody}
              </p>
              <button
                type="button"
                onClick={() => setTab('file')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{lang === 'hi' ? 'पहली शिकायत दर्ज करें' : 'File a Complaint'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left List */}
              <div className="lg:col-span-5 bg-surface-container-low rounded-lg border border-outline-variant/40 divide-y divide-outline-variant/30 overflow-hidden">
                {filteredList.map((c) => {
                  const active = c.id === selectedId;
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
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        active
                          ? 'bg-surface-container-lowest border-l-4 border-l-primary'
                          : sla.isOverdue
                          ? 'bg-error-container/15 hover:bg-error-container/25 border-l-4 border-l-error'
                          : 'hover:bg-surface-container/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-primary">#{c.referenceNo}</span>
                          {c.isPrototype && (
                            <span className="px-1.5 py-0.5 rounded bg-tertiary-fixed/60 text-[10px] font-semibold text-on-tertiary-fixed-variant">
                              {t.prototypeBadge}
                            </span>
                          )}
                          {sla.isOverdue && (
                            <span className="px-1.5 py-0.5 rounded bg-error text-white text-[10px] font-bold">
                              {lang === 'hi' ? 'विलंबित' : 'OVERDUE'}
                            </span>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusBadgeClass(
                            c.status
                          )}`}
                        >
                          {STATUS_LABELS[c.status]?.[lang] ?? c.status}
                        </span>
                      </div>
                      <div className="font-display font-bold text-sm text-primary mt-1.5 line-clamp-2">
                        {c.title}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-on-surface-variant">
                        <span>{labelFor(DEPARTMENT_LABELS, c.department, lang)}</span>
                        <span className="flex items-center gap-2">
                          {(c.upvotesCount ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-primary">
                              <ThumbsUp className="w-3 h-3" />
                              {c.upvotesCount}
                            </span>
                          )}
                          <span className="tabular-nums">{formatDate(c.updatedAt)}</span>
                        </span>
                      </div>
                      {c.status !== 'Resolved' && (
                        <div
                          className={`mt-1.5 text-[11px] font-semibold tabular-nums ${
                            sla.isOverdue ? 'text-error' : 'text-secondary'
                          }`}
                        >
                          SLA: {lang === 'hi' ? sla.countdownLabelHi : sla.countdownLabelEn}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right Detail Panel */}
              <div className="lg:col-span-7 bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 sm:p-6 space-y-6">
                {detailLoading && !detailComplaint ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    <span>{lang === 'hi' ? 'विवरण लोड हो रहा है...' : 'Loading details...'}</span>
                  </div>
                ) : detailError ? (
                  <div className="p-4 rounded-lg bg-error-container/40 border border-error/30 text-sm text-on-error-container">
                    {detailError}
                  </div>
                ) : detailComplaint ? (
                  <>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-surface-container text-primary">
                            #{detailComplaint.referenceNo}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-tertiary-fixed/50 text-on-tertiary-fixed-variant">
                            {t.prototypeBadge} {lang === 'hi' ? 'संदर्भ' : 'Reference'}
                          </span>
                          {detailComplaint.mergedIntoId && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-secondary/15 text-secondary">
                              {lang === 'hi' ? 'मुख्य शिकायत में विलय' : 'Merged into primary report'}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            type="button"
                            onClick={() =>
                              downloadComplaintPdf(detailComplaint, detailTimeline, lang)
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'PDF डाउनलोड' : 'Download PDF'}</span>
                          </button>
                          {detailComplaint.status !== 'Resolved' && !detailComplaint.mergedIntoId && (
                            <button
                              type="button"
                              disabled={upvotingId === detailComplaint.id}
                              onClick={() => handleToggleUpvote(detailComplaint.id)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                                detailComplaint.userHasUpvoted
                                  ? 'bg-primary text-on-primary border-primary'
                                  : 'bg-surface-container-low text-primary border-outline-variant hover:bg-surface-container'
                              }`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                              <span className="tabular-nums">
                                {detailComplaint.userHasUpvoted
                                  ? lang === 'hi'
                                    ? 'समर्थित'
                                    : 'Supported'
                                  : lang === 'hi'
                                  ? 'समर्थन करें'
                                  : 'Support'}{' '}
                                ({detailComplaint.upvotesCount ?? 0})
                              </span>
                            </button>
                          )}
                          <span
                            className={`px-2.5 py-1 rounded border text-xs font-bold ${statusBadgeClass(
                              detailComplaint.status
                            )}`}
                          >
                            {STATUS_LABELS[detailComplaint.status]?.[lang] ?? detailComplaint.status}
                          </span>
                        </div>
                      </div>

                      <h2 className="font-display text-xl font-bold text-primary">
                        {detailComplaint.title}
                      </h2>
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        {detailComplaint.description}
                      </p>
                    </div>

                    {/* Live SLA Countdown Banner */}
                    {(() => {
                      const detailSla = computeSlaState({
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
                          className={`p-3.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-3 ${
                            detailSla.isOverdue
                              ? 'bg-error-container/35 border-error/40 text-on-error-container'
                              : 'bg-surface-container-low border-outline-variant/50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {detailSla.isOverdue ? (
                              <AlertTriangle className="w-4 h-4 text-error shrink-0" />
                            ) : (
                              <Clock className="w-4 h-4 text-secondary shrink-0" />
                            )}
                            <div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-outline mr-2">
                                {lang === 'hi' ? 'SLA समय-सीमा:' : 'SLA Timer:'}
                              </span>
                              <span
                                className={`font-bold tabular-nums ${
                                  detailSla.isOverdue ? 'text-error' : 'text-primary'
                                }`}
                              >
                                {lang === 'hi'
                                  ? detailSla.countdownLabelHi
                                  : detailSla.countdownLabelEn}
                              </span>
                            </div>
                          </div>
                          <div className="text-[11px] font-medium">
                            {detailComplaint.status === 'Resolved'
                              ? lang === 'hi'
                                ? `श्रेणी SLA लक्ष्य: ${detailSla.slaHours} घंटे`
                                : `Category SLA target: ${detailSla.slaHours}h`
                              : detailSla.isOverdue
                              ? lang === 'hi'
                                ? `अग्रसारित: ${detailSla.escalationTargetHi}`
                                : `OVERDUE · Escalated to ${detailSla.escalationTargetEn}`
                              : lang === 'hi'
                              ? `${detailSla.slaHours}h लक्ष्य · उल्लंघन पर: ${detailSla.escalationTargetHi}`
                              : `${detailSla.slaHours}h target · Escalates to ${detailSla.escalationTargetEn}`}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs">
                      <div>
                        <div className="text-outline">{t.trackPage.category}</div>
                        <div className="font-semibold text-primary mt-0.5">
                          {labelFor(CATEGORY_LABELS, detailComplaint.category, lang)}
                        </div>
                      </div>
                      <div>
                        <div className="text-outline">{t.trackPage.department}</div>
                        <div className="font-semibold text-primary mt-0.5">
                          {labelFor(DEPARTMENT_LABELS, detailComplaint.department, lang)}
                        </div>
                      </div>
                      <div>
                        <div className="text-outline">{t.trackPage.priority}</div>
                        <div className="font-semibold text-primary mt-0.5">
                          {labelFor(PRIORITY_LABELS, detailComplaint.priority, lang)}
                        </div>
                      </div>
                      <div>
                        <div className="text-outline">{t.trackPage.assignedTo}</div>
                        <div className="font-semibold text-primary mt-0.5">
                          {detailComplaint.assignedTo ||
                            (lang === 'hi' ? 'आवंटन प्रतीक्षित' : 'Pending assignment')}
                        </div>
                      </div>
                    </div>

                    {/* Location & Private Photo */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-primary flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'स्थान विवरण' : 'Location Details'}</span>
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

                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-primary flex items-center gap-1.5">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>{lang === 'hi' ? 'अपलोड किया गया साक्ष्य फोटो' : 'Evidence Photo'}</span>
                        </div>
                        {detailComplaint.hasPhoto && !photoLoadError ? (
                          <img
                            src={`/api/complaints/${encodeURIComponent(detailComplaint.id)}/photo`}
                            alt={detailComplaint.title}
                            onError={() => setPhotoLoadError(true)}
                            className="w-full h-44 object-cover rounded-lg border border-outline-variant/60 bg-surface-container"
                          />
                        ) : (
                          <div className="w-full h-44 rounded-lg border border-dashed border-outline-variant/70 bg-surface-container-low flex items-center justify-center text-xs text-on-surface-variant p-4 text-center">
                            {detailComplaint.hasPhoto
                              ? lang === 'hi'
                                ? 'फोटो लोड नहीं हो सकी'
                                : 'Unable to load private evidence photo.'
                              : lang === 'hi'
                              ? 'इस शिकायत के साथ कोई फोटो संलग्न नहीं है।'
                              : 'No photo attached to this grievance.'}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Public Resolution Notes */}
                    {detailComplaint.resolutionNotes && (
                      <div className="p-4 rounded-lg bg-primary/10 border border-primary/25 space-y-1">
                        <div className="text-xs font-bold text-primary">
                          {lang === 'hi' ? 'आधिकारिक समाधान टिप्पणी' : 'Public Resolution Notes'}
                        </div>
                        <p className="text-sm text-on-surface">{detailComplaint.resolutionNotes}</p>
                      </div>
                    )}

                    {/* Status Timeline */}
                    <div className="space-y-3">
                      <h3 className="font-display text-sm font-bold text-primary">
                        {t.trackPage.timelineTitle}
                      </h3>
                      <div className="space-y-3 border-t border-outline-variant/30 pt-3">
                        {detailTimeline.map((evt, idx) => {
                          const isLatest = idx === detailTimeline.length - 1;
                          return (
                            <div key={evt.id} className="flex items-start gap-3">
                              {isLatest ? (
                                <Clock className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-bold text-primary">
                                    {STATUS_LABELS[evt.status]?.[lang] ?? evt.status}
                                  </span>
                                  <span className="text-outline tabular-nums">
                                    {formatDate(evt.createdAt)}
                                  </span>
                                </div>
                                {evt.publicNote && (
                                  <p className="text-xs text-on-surface-variant mt-0.5">
                                    {evt.publicNote}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Citizen Feedback & Reopen Actions when Resolved */}
                    {detailComplaint.status === 'Resolved' && (
                      <div className="pt-4 border-t border-outline-variant/40 space-y-4">
                        {/* Rating Feedback */}
                        {detailComplaint.feedbackRating ? (
                          <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs space-y-1">
                            <div className="font-semibold text-primary">
                              {lang === 'hi' ? 'आपकी दी गई रेटिंग' : 'Your Feedback Rating'}:{' '}
                              <span className="tabular-nums">{detailComplaint.feedbackRating}/5</span>
                            </div>
                            {detailComplaint.feedbackComment && (
                              <p className="text-on-surface-variant">{detailComplaint.feedbackComment}</p>
                            )}
                          </div>
                        ) : (
                          <form
                            onSubmit={handleFeedbackSubmit}
                            className="p-4 rounded-lg bg-surface-container-low border border-outline-variant/50 space-y-3"
                          >
                            <div className="text-xs font-bold text-primary">
                              {lang === 'hi'
                                ? 'क्या आप समाधान से संतुष्ट हैं? रेटिंग दें:'
                                : 'How satisfied are you with this resolution?'}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => setFeedbackRating(star)}
                                  aria-label={`Rate ${star} stars`}
                                  className="p-1 cursor-pointer"
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      star <= feedbackRating
                                        ? 'fill-secondary text-secondary'
                                        : 'text-outline-variant'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              value={feedbackComment}
                              onChange={(e) => setFeedbackComment(e.target.value)}
                              placeholder={
                                lang === 'hi'
                                  ? 'वैकल्पिक टिप्पणी लिखें...'
                                  : 'Optional feedback comment...'
                              }
                              className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary"
                            />
                            {feedbackMessage && (
                              <p className="text-xs text-primary font-medium">{feedbackMessage}</p>
                            )}
                            <button
                              type="submit"
                              disabled={feedbackSubmitting}
                              className="px-4 py-1.5 rounded bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container cursor-pointer disabled:opacity-50"
                            >
                              {feedbackSubmitting
                                ? lang === 'hi'
                                  ? 'सहेजा जा रहा है...'
                                  : 'Submitting...'
                                : lang === 'hi'
                                ? 'प्रतिक्रिया सबमिट करें'
                                : 'Submit Feedback'}
                            </button>
                          </form>
                        )}

                        {/* Reopen Request */}
                        <div>
                          {!showReopenBox ? (
                            <button
                              type="button"
                              onClick={() => setShowReopenBox(true)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-error hover:underline cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'hi'
                                  ? 'समस्या अभी भी बनी हुई है? शिकायत पुनः खोलने का अनुरोध करें'
                                  : 'Issue still unresolved? Request to reopen complaint'}
                              </span>
                            </button>
                          ) : (
                            <form
                              onSubmit={handleReopenSubmit}
                              className="p-4 rounded-lg bg-error-container/25 border border-error/30 space-y-3"
                            >
                              <label className="block text-xs font-bold text-primary">
                                {lang === 'hi'
                                  ? 'शिकायत पुनः खोलने का कारण'
                                  : 'Reason for reopening complaint'}
                              </label>
                              <textarea
                                rows={2}
                                value={reopenReason}
                                onChange={(e) => setReopenReason(e.target.value)}
                                placeholder={
                                  lang === 'hi'
                                    ? 'बताएं कि समस्या अभी भी क्यों बनी हुई है...'
                                    : 'Describe why the problem persists...'
                                }
                                className="w-full px-3 py-2 rounded bg-surface-container-lowest border border-outline-variant text-xs focus:outline-none focus:border-primary"
                              />
                              {reopenError && <p className="text-xs text-error">{reopenError}</p>}
                              <div className="flex items-center gap-2">
                                <button
                                  type="submit"
                                  disabled={reopenSubmitting}
                                  className="px-3.5 py-1.5 rounded bg-error text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {reopenSubmitting
                                    ? lang === 'hi'
                                      ? 'भेजा जा रहा है...'
                                      : 'Reopening...'
                                    : lang === 'hi'
                                    ? 'पुनः खोलने की पुष्टि करें'
                                    : 'Confirm Reopen'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowReopenBox(false)}
                                  className="px-3 py-1.5 rounded border border-outline-variant text-xs font-semibold text-on-surface-variant cursor-pointer"
                                >
                                  {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FILE COMPLAINT */}
      {tab === 'file' && (
        <div className="max-w-[920px] space-y-6">
          {createdComplaint && (
            <div className="p-5 rounded-lg bg-primary/10 border border-primary/30 space-y-2">
              <div className="flex items-center gap-2 text-primary font-display font-bold text-lg">
                <CheckCircle2 className="w-5 h-5" />
                <span>
                  {lang === 'hi' ? 'शिकायत सफलतापूर्वक दर्ज हो गई!' : 'Complaint Recorded Successfully!'}
                </span>
              </div>
              <p className="text-sm text-on-surface">
                {lang === 'hi' ? 'आपकी प्रोटोटाइप संदर्भ संख्या:' : 'Your Prototype Reference Number:'}{' '}
                <strong className="font-mono text-primary">#{createdComplaint.referenceNo}</strong>
              </p>
              <p className="text-xs text-on-surface-variant">
                {lang === 'hi'
                  ? 'प्रोटोटाइप सूचना: यह संदर्भ संख्या केवल प्रोटोटाइप ट्रैकिंग के लिए है, यह कोई आधिकारिक नगरपालिका शिकायत संख्या नहीं है।'
                  : 'Prototype Notice: This reference number is generated strictly for JANSETU prototype tracking and is not an official municipal complaint number.'}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setTab('list')}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer"
                >
                  {lang === 'hi' ? 'मेरी शिकायतों में देखें' : 'View in My Complaints'}
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmitComplaint}
            noValidate
            className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-5 sm:p-6 space-y-6"
          >
            {/* Step 1: Photo Upload + Location */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Photo Upload */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-primary">
                  {lang === 'hi' ? '1. समस्या का फोटो (वैकल्पिक, JPG/PNG, अधिकतम 5 MB)' : '1. Issue Photo (Optional, JPG/PNG, Max 5 MB)'}
                </label>

                {photoPreviewUrl ? (
                  <div className="relative rounded-lg overflow-hidden border border-outline-variant/70 bg-surface-container">
                    <img
                      src={photoPreviewUrl}
                      alt={lang === 'hi' ? 'अपलोड किया गया पूर्वावलोकन' : 'Uploaded issue preview'}
                      className="w-full h-56 object-cover"
                    />
                    <div className="p-2.5 bg-surface-container-low border-t border-outline-variant/50 flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-on-surface-variant">{photoFile?.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-lowest text-primary font-semibold hover:bg-surface-container cursor-pointer">
                          {lang === 'hi' ? 'बदलें' : 'Replace'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png"
                            className="sr-only"
                            onChange={(e) => handlePhotoChange(e.target.files?.[0] || null)}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handlePhotoChange(null)}
                          className="p-1 rounded text-error hover:bg-error-container/40 cursor-pointer"
                          aria-label="Remove photo"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center h-56 rounded-lg border-2 border-dashed border-outline-variant/80 bg-surface-container-low hover:border-primary transition-colors cursor-pointer p-5 text-center space-y-2">
                    <Upload className="w-7 h-7 text-primary" />
                    <div className="text-sm font-semibold text-primary">
                      {lang === 'hi' ? 'JPG या PNG फोटो चुनने के लिए क्लिक करें' : 'Click to upload JPG or PNG image'}
                    </div>
                    <div className="text-xs text-on-surface-variant">
                      {lang === 'hi'
                        ? 'अधिकतम 5 MB · सर्वर पर निजी रूप से सुरक्षित'
                        : 'Max 5 MB · Stored privately on server (owner & admin only)'}
                    </div>
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      className="sr-only"
                      onChange={(e) => handlePhotoChange(e.target.files?.[0] || null)}
                    />
                  </label>
                )}

                {photoError && <p className="text-xs text-error font-medium">{photoError}</p>}
              </div>

              {/* Map & Address */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-primary">
                  {lang === 'hi' ? '2. स्थान चुनें (मानचित्र पिन या पता)' : '2. Location (Map Pin or Address)'}
                </label>
                <CivicLeafletMap
                  mode="picker"
                  lat={lat}
                  lng={lng}
                  onSelectCoords={(nextLat, nextLng) => {
                    setLat(nextLat);
                    setLng(nextLng);
                  }}
                  lang={lang}
                  heightClass="h-56"
                />
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder={
                    lang === 'hi'
                      ? 'सड़क, लैंडमार्क या वार्ड पता दर्ज करें (जैसे 12वीं मेन, इंदिरानगर)'
                      : 'Enter street, landmark, or ward address (e.g. 12th Main, Indiranagar)'
                  }
                  className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Step 2: Description + Voice + Gemini Suggestion */}
            <div className="pt-4 border-t border-outline-variant/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-primary">
                    {lang === 'hi' ? '3. समस्या का विवरण और AI वर्गीकरण सहायता' : '3. Description & AI Classification Assist'}
                  </label>
                  <p className="text-[11px] text-secondary font-semibold">
                    {lang === 'hi'
                      ? 'AI सुझाव, उपयोग से पहले सत्यापित करें'
                      : 'AI suggestion, verify before use'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <VoiceMicButton
                    lang={lang}
                    onTranscript={(spoken) =>
                      setDescription((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken))
                    }
                  />
                  <button
                    type="button"
                    onClick={handleAiSuggest}
                    disabled={aiLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-secondary/90 disabled:opacity-50 cursor-pointer"
                  >
                    {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>
                      {aiLoading
                        ? lang === 'hi'
                          ? 'AI विश्लेषण कर रहा है...'
                          : 'Analyzing with Gemini...'
                        : lang === 'hi'
                        ? 'AI से श्रेणी व विवरण सुझाएं'
                        : 'Suggest Details with Gemini'}
                    </span>
                  </button>
                </div>
              </div>

              {aiBanner && (
                <div
                  className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                    aiBanner.type === 'success'
                      ? 'bg-primary/10 border-primary/25 text-primary'
                      : 'bg-error-container/50 border-error/30 text-on-error-container'
                  }`}
                >
                  {aiBanner.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                  )}
                  <span>{aiBanner.text}</span>
                </div>
              )}

              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'यहाँ समस्या का संक्षिप्त विवरण लिखें (जैसे पिछले दो दिनों से मुख्य पाइपलाइन से पानी बह रहा है)...'
                    : 'Describe the civic issue clearly (you can then click Suggest Details with Gemini or fill all fields manually)...'
                }
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            {/* Step 3: Editable Review Fields */}
            <div className="space-y-4">
              <div className="text-xs text-on-surface-variant">
                {lang === 'hi'
                  ? 'सबमिट करने से पहले सभी फ़ील्ड की समीक्षा करें और आवश्यकतानुसार बदलें:'
                  : 'Review and edit all complaint fields before submitting:'}
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1.5">
                  {lang === 'hi' ? 'शिकायत शीर्षक' : 'Complaint Title'}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    lang === 'hi' ? 'जैसे मुख्य पाइपलाइन में रिसाव' : 'e.g. Broken Water Feeder Pipeline'
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-primary mb-1.5">
                    {t.trackPage.category}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  >
                    {CIVIC_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {labelFor(CATEGORY_LABELS, cat, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-primary mb-1.5">
                    {t.trackPage.department}
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  >
                    {CIVIC_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {labelFor(DEPARTMENT_LABELS, dept, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-primary mb-1.5">
                    {t.trackPage.priority}
                  </label>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as 'Low' | 'Medium' | 'High' | 'Urgent')
                    }
                    className="w-full px-3 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  >
                    {CIVIC_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {labelFor(PRIORITY_LABELS, p, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Nearby Duplicate Detection Panel */}
            {(checkingDuplicates || duplicateMatches.length > 0) && (
              <div className="p-4 rounded-lg bg-tertiary-fixed/35 border border-outline-variant/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-primary">
                    <AlertTriangle className="w-4 h-4 text-secondary shrink-0" />
                    <span>
                      {lang === 'hi'
                        ? 'आस-पास की समान शिकायतें (200 मी. के भीतर)'
                        : 'Similar complaints nearby (within 200 m)'}
                    </span>
                  </div>
                  {checkingDuplicates && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-outline">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>{lang === 'hi' ? 'जाँच हो रही है...' : 'Checking...'}</span>
                    </span>
                  )}
                </div>

                {duplicateActionMsg && (
                  <div className="p-2.5 rounded bg-primary/10 border border-primary/25 text-xs font-semibold text-primary flex items-center justify-between gap-2">
                    <span>{duplicateActionMsg}</span>
                    <button
                      type="button"
                      onClick={() => setTab('list')}
                      className="underline cursor-pointer shrink-0"
                    >
                      {lang === 'hi' ? 'मेरी शिकायतें देखें' : 'View My Complaints'}
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  {duplicateMatches.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-lg bg-surface-container-lowest border border-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-primary">#{m.referenceNo}</span>
                          <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-semibold text-primary">
                            {STATUS_LABELS[m.status]?.[lang] ?? m.status}
                          </span>
                          <span className="text-[11px] text-secondary font-semibold tabular-nums">
                            {m.distanceMeters} m · {m.similarityPercent}%{' '}
                            {lang === 'hi' ? 'समानता' : 'match'}
                          </span>
                        </div>
                        <div className="font-semibold text-on-surface truncate">{m.title}</div>
                        <div className="text-[11px] text-on-surface-variant">{m.generalArea}</div>
                      </div>

                      <button
                        type="button"
                        disabled={upvotingId === m.id}
                        onClick={() => handleToggleUpvote(m.id, true)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer shrink-0 ${
                          m.userHasUpvoted
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-low text-primary border-outline-variant hover:bg-surface-container'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span className="tabular-nums">
                          {m.userHasUpvoted
                            ? lang === 'hi'
                              ? 'समर्थित'
                              : 'Supported'
                            : lang === 'hi'
                            ? 'मौजूदा शिकायत का समर्थन करें'
                            : 'Support Existing'}{' '}
                          ({m.upvotesCount})
                        </span>
                      </button>
                    </div>
                  ))}
                </div>

                {!duplicateConfirmedNew && (
                  <div className="flex items-center justify-between gap-3 pt-1 text-xs">
                    <span className="text-on-surface-variant">
                      {lang === 'hi'
                        ? 'आप ऊपर मौजूदा शिकायत को वोट दे सकते हैं या फिर भी नई शिकायत दर्ज कर सकते हैं।'
                        : 'You can support an existing complaint above instead of filing a duplicate, or continue anyway.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDuplicateConfirmedNew(true)}
                      className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer shrink-0"
                    >
                      {lang === 'hi' ? 'फिर भी नई शिकायत दर्ज करें' : 'File as New Anyway'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {submitError && (
              <div className="p-3.5 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2 text-sm text-on-error-container">
                <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant/30">
              <span className="text-xs text-on-surface-variant">
                {lang === 'hi'
                  ? `प्रोटोटाइप संदर्भ (JS-2026-XXXX) · श्रेणी SLA: ${getSlaHoursForCategory(category)} घंटे`
                  : `Generates Prototype reference (JS-2026-XXXX) · Category SLA: ${getSlaHoursForCategory(category)}h`}
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {submitting
                    ? lang === 'hi'
                      ? 'सबमिट हो रहा है...'
                      : 'Submitting...'
                    : lang === 'hi'
                    ? 'शिकायत सबमिट करें'
                    : 'Submit Complaint'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: CIVIC MAP */}
      {tab === 'map' && (
        <div className="space-y-4">
          <div className="bg-surface-container-low p-4 rounded-lg border border-outline-variant/40 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-outline uppercase mb-1">
                  {t.trackPage.category}
                </label>
                <select
                  value={mapCategory}
                  onChange={(e) => setMapCategory(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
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
                <label className="block text-[11px] font-semibold text-outline uppercase mb-1">
                  {lang === 'hi' ? 'स्थिति' : 'Status'}
                </label>
                <select
                  value={mapStatus}
                  onChange={(e) => setMapStatus(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
                >
                  <option value="All">{lang === 'hi' ? 'सभी स्थितियां' : 'All Statuses'}</option>
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]?.[lang] ?? s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowHeatLayer((prev) => !prev)}
                  aria-pressed={showHeatLayer}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    showHeatLayer
                      ? 'bg-secondary text-on-secondary border-secondary'
                      : 'bg-surface-container-lowest text-primary border-outline-variant/70 hover:bg-surface-container'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>{lang === 'hi' ? 'हीट मैप परत' : 'Heat Map Layer'}</span>
                </button>
              </div>
            </div>

            <div className="text-xs text-on-surface-variant max-w-md">
              {lang === 'hi'
                ? 'गोपनीयता सुरक्षा: सार्वजनिक मानचित्र व हीट मैप पर केवल अनुमानित क्षेत्र (~100 मीटर) और सामान्य स्थिति दिखाई जाती है, निजी पता या फोटो नहीं।'
                : 'Privacy Notice: Public pins and the heat layer use approximate neighborhood coordinates (~100m) only, without private addresses, names, or photos.'}
            </div>
          </div>

          {mapError && (
            <div className="p-4 rounded-lg bg-error-container/40 border border-error/30 text-sm text-on-error-container">
              {mapError}
            </div>
          )}

          {mapLoading ? (
            <div className="h-96 rounded-lg bg-surface-container-low border border-outline-variant/40 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span>{lang === 'hi' ? 'मानचित्र लोड हो रहा है...' : 'Loading civic map...'}</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-8">
                  <CivicLeafletMap
                    mode="pins"
                    pins={mapPins}
                    showHeatLayer={showHeatLayer}
                    focusCoords={focusCoords}
                    lang={lang}
                    heightClass="h-[420px]"
                  />
                </div>

                {/* Ranked Open-Complaint Hotspots List (Privacy-Limited) */}
                <div className="lg:col-span-4 bg-surface-container-low rounded-lg border border-outline-variant/50 overflow-hidden">
                  <div className="p-3.5 border-b border-outline-variant/40 bg-surface-container flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                      <Flame className="w-4 h-4 text-secondary shrink-0" />
                      <span>{lang === 'hi' ? 'सक्रिय शिकायत हॉटस्पॉट' : 'Open Complaint Hotspots'}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-outline tabular-nums">
                      {mapHotspots.length}
                    </span>
                  </div>

                  {mapHotspots.length === 0 ? (
                    <div className="p-5 text-xs text-on-surface-variant text-center">
                      {lang === 'hi'
                        ? 'वर्तमान फ़िल्टर में कोई सक्रिय हॉटस्पॉट नहीं मिला।'
                        : 'No open complaint hotspots for the active filters.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-outline-variant/30 max-h-[372px] overflow-y-auto">
                      {mapHotspots.map((spot, idx) => (
                        <button
                          key={spot.area}
                          type="button"
                          onClick={() =>
                            setFocusCoords({ lat: spot.lat, lng: spot.lng, zoom: 14 })
                          }
                          className="w-full text-left p-3.5 hover:bg-surface-container-lowest transition-colors cursor-pointer space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-xs text-primary">
                              #{idx + 1} · {spot.area}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary text-[11px] font-bold tabular-nums shrink-0">
                              {spot.openCount} {lang === 'hi' ? 'सक्रिय' : 'open'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-variant">
                            <span>{labelFor(CATEGORY_LABELS, spot.topCategory, lang)}</span>
                            {spot.overdueCount > 0 && (
                              <span className="font-bold text-error tabular-nums">
                                {spot.overdueCount} {lang === 'hi' ? 'विलंबित' : 'overdue'}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-surface-container-low rounded-lg border border-outline-variant/40 p-4">
                <div className="text-xs font-bold text-primary mb-2 tabular-nums">
                  {lang === 'hi'
                    ? `मानचित्र पर प्रदर्शित शिकायतें: ${mapPins.length}`
                    : `Mapped Grievances Shown: ${mapPins.length}`}
                </div>
                {mapPins.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">
                    {lang === 'hi'
                      ? 'चयनित फ़िल्टर के लिए कोई मानचित्र पिन उपलब्ध नहीं है।'
                      : 'No mapped complaints match the selected filters.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {mapPins.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded bg-surface-container-lowest border border-outline-variant/50 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-primary">#{p.referenceNo}</span>
                          {p.isPrototype && (
                            <span className="px-1.5 py-0.5 rounded bg-tertiary-fixed/60 text-[10px] font-semibold text-on-tertiary-fixed-variant">
                              {t.prototypeBadge}
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-on-surface line-clamp-1">{p.title}</div>
                        <div className="text-on-surface-variant">{p.generalArea}</div>
                        <div className="font-semibold text-secondary">
                          {STATUS_LABELS[p.status]?.[lang] ?? p.status}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
