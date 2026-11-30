import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  History,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { DEPARTMENT_LABELS, labelFor } from '../../constants/civic';
import type {
  OfficerAccessRequestRecord,
  OfficerAccountRecord,
  OfficerAuditLogRecord,
} from '../../types';

export function OfficerManagementPanel() {
  const { lang } = useLanguage();
  const { authFetch } = useAuth();

  const [requests, setRequests] = useState<OfficerAccessRequestRecord[]>([]);
  const [officers, setOfficers] = useState<OfficerAccountRecord[]>([]);
  const [auditLog, setAuditLog] = useState<OfficerAuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [tempPasswordBanner, setTempPasswordBanner] = useState<{
    email: string;
    password: string;
  } | null>(null);

  // Reject reason modal/inline state
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Suspend reason inline state
  const [suspendingId, setSuspendingId] = useState<string | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/officers');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load officer records.');
      setRequests(data.requests || []);
      setOfficers(data.officers || []);
      setAuditLog(data.auditLog || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load officer management data.');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async (req: OfficerAccessRequestRecord) => {
    setActionError(null);
    setActionSuccess(null);
    setTempPasswordBanner(null);
    setActionBusyId(req.id);
    try {
      const res = await authFetch(`/api/admin/officers/requests/${encodeURIComponent(req.id)}/approve`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to approve request.');

      setActionSuccess(
        lang === 'hi'
          ? `${req.name} (${req.department}) को विभाग अधिकारी के रूप में स्वीकृत किया गया।`
          : `Approved ${req.name} as Department Officer (${req.department}).`
      );
      if (data.temporaryPassword) {
        setTempPasswordBanner({
          email: req.email,
          password: data.temporaryPassword,
        });
      }
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectConfirm = async (reqId: string) => {
    setActionError(null);
    setActionSuccess(null);
    if (rejectReason.trim().length < 5) {
      setActionError(
        lang === 'hi'
          ? 'कृपया कम से कम 5 अक्षरों में अस्वीकृति का कारण लिखें।'
          : 'Please provide a rejection reason (at least 5 characters).'
      );
      return;
    }

    setActionBusyId(reqId);
    try {
      const res = await authFetch(`/api/admin/officers/requests/${encodeURIComponent(reqId)}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reject request.');

      setRejectingId(null);
      setRejectReason('');
      setActionSuccess(
        lang === 'hi' ? 'अनुरोध अस्वीकृत कर ऑडिट लॉग में दर्ज किया गया।' : 'Request rejected and logged.'
      );
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Rejection failed.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSuspend = async (officerId: string) => {
    setActionError(null);
    setActionSuccess(null);
    setActionBusyId(officerId);
    try {
      const res = await authFetch(`/api/admin/officers/${encodeURIComponent(officerId)}/suspend`, {
        method: 'POST',
        body: JSON.stringify({
          reason: suspendReason.trim() || 'Suspended by Super Admin',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to suspend officer.');

      setSuspendingId(null);
      setSuspendReason('');
      setActionSuccess(
        lang === 'hi' ? 'अधिकारी खाता निलंबित कर दिया गया।' : 'Officer account suspended.'
      );
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Suspend failed.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleReactivate = async (officerId: string) => {
    setActionError(null);
    setActionSuccess(null);
    setActionBusyId(officerId);
    try {
      const res = await authFetch(`/api/admin/officers/${encodeURIComponent(officerId)}/reactivate`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Reactivated by Super Admin' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reactivate officer.');

      setActionSuccess(
        lang === 'hi' ? 'अधिकारी खाता पुनः सक्रिय कर दिया गया।' : 'Officer account reactivated.'
      );
      await loadData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Reactivation failed.');
    } finally {
      setActionBusyId(null);
    }
  };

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

  const pendingRequests = requests.filter((r) => r.status === 'Pending');
  const reviewedRequests = requests.filter((r) => r.status !== 'Pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary">
            {lang === 'hi' ? 'अधिकारी पहुंच एवं भूमिका प्रबंधन' : 'Department Officer Management'}
          </h1>
          <p className="text-sm text-on-surface-variant">
            {lang === 'hi'
              ? 'लंबित अधिकारी अनुरोधों को स्वीकृत या अस्वीकृत करें, सक्रिय खातों का प्रबंधन करें और प्रत्येक निर्णय का ऑडिट लॉग देखें।'
              : 'Approve or reject pending officer access requests, suspend or reactivate accounts, and review the immutable approval audit log.'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{lang === 'hi' ? 'ताज़ा करें' : 'Refresh'}</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2.5 text-sm text-on-error-container"
        >
          <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="p-4 rounded-lg bg-primary/10 border border-primary/25 flex items-start gap-2.5 text-sm text-primary font-medium"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {tempPasswordBanner && (
        <div className="p-4 rounded-lg bg-tertiary-fixed/50 border border-outline-variant text-xs text-on-tertiary-fixed-variant space-y-1.5">
          <div className="font-bold">
            {lang === 'hi'
              ? 'प्रोटोटाइप अस्थायी अधिकारी पासवर्ड (एक बार प्रदर्शित):'
              : 'Prototype Temporary Officer Password (Shown Once):'}
          </div>
          <div className="font-mono text-sm text-primary">
            {tempPasswordBanner.email} / <strong>{tempPasswordBanner.password}</strong>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-error-container/40 border border-error/30 text-sm text-on-error-container">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-12 bg-surface-container-low rounded-lg border border-outline-variant/40 flex items-center justify-center gap-2 text-sm text-on-surface-variant">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
          <span>{lang === 'hi' ? 'अधिकारी रिकॉर्ड लोड हो रहे हैं...' : 'Loading officer records...'}</span>
        </div>
      ) : (
        <div className="space-y-8">
          {/* 1. PENDING ACCESS REQUESTS */}
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/60 overflow-hidden">
            <div className="px-5 py-4 bg-surface-container-low border-b border-outline-variant/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <UserCheck className="w-4 h-4 text-secondary" />
                <span>
                  {lang === 'hi' ? 'लंबित अधिकारी पहुंच अनुरोध' : 'Pending Officer Access Requests'} (
                  {pendingRequests.length})
                </span>
              </div>
              <span className="text-[11px] font-semibold text-outline">
                {lang === 'hi' ? 'केवल सुपर एडमिन' : 'Super Admin Only'}
              </span>
            </div>

            {pendingRequests.length === 0 ? (
              <div className="p-8 text-center text-sm text-on-surface-variant">
                {lang === 'hi'
                  ? 'अभी कोई लंबित अधिकारी पहुंच अनुरोध नहीं है।'
                  : 'No pending officer access requests at this time.'}
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/40">
                {pendingRequests.map((req) => {
                  const isBusy = actionBusyId === req.id;
                  const isRejectOpen = rejectingId === req.id;
                  return (
                    <div key={req.id} className="p-5 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-base font-bold text-primary">{req.name}</span>
                            <span className="px-2 py-0.5 rounded bg-tertiary-fixed/60 border border-outline-variant text-[11px] font-bold text-on-tertiary-fixed-variant">
                              {lang === 'hi' ? 'लंबित (Pending)' : 'Pending'}
                            </span>
                          </div>
                          <div className="text-xs text-on-surface-variant flex flex-wrap gap-x-4 gap-y-1">
                            <span>
                              <strong>{lang === 'hi' ? 'ईमेल:' : 'Email:'}</strong> {req.email}
                            </span>
                            <span>
                              <strong>{lang === 'hi' ? 'विभाग:' : 'Department:'}</strong>{' '}
                              {labelFor(DEPARTMENT_LABELS, req.department, lang)}
                            </span>
                            <span>
                              <strong>{lang === 'hi' ? 'पदनाम:' : 'Designation:'}</strong> {req.designation}
                            </span>
                            <span>
                              <strong>{lang === 'hi' ? 'कर्मचारी आईडी:' : 'Employee ID:'}</strong>{' '}
                              <span className="font-mono">{req.employeeId}</span>
                            </span>
                          </div>
                          <p className="text-xs text-on-surface bg-surface-container-low p-3 rounded-lg border border-outline-variant/40">
                            <strong>{lang === 'hi' ? 'अनुरोध का कारण:' : 'Reason:'}</strong> {req.reason}
                          </p>
                          <div className="text-[11px] text-outline tabular-nums">
                            {lang === 'hi' ? 'अनुरोध तिथि:' : 'Submitted:'} {formatDate(req.createdAt)}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleApprove(req)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>{lang === 'hi' ? 'स्वीकृत करें' : 'Approve'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectingId(isRejectOpen ? null : req.id);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-error/40 text-error hover:bg-error-container/30 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{lang === 'hi' ? 'अस्वीकृत करें' : 'Reject'}</span>
                          </button>
                        </div>
                      </div>

                      {isRejectOpen && (
                        <div className="p-3.5 rounded-lg bg-error-container/20 border border-error/30 space-y-2.5">
                          <label
                            htmlFor={`reject-reason-${req.id}`}
                            className="block text-xs font-semibold text-error"
                          >
                            {lang === 'hi'
                              ? 'अस्वीकृति का कारण दर्ज करें (अनिवार्य):'
                              : 'Rejection Reason (Required):'}
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              id={`reject-reason-${req.id}`}
                              type="text"
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder={
                                lang === 'hi'
                                  ? 'जैसे विभाग या कर्मचारी आईडी सत्यापित नहीं हो सका...'
                                  : 'e.g. Employee ID could not be verified with department roster...'
                              }
                              className="flex-1 px-3 py-2 rounded-lg bg-surface-container-lowest border border-error/40 text-xs focus:outline-none focus:border-error"
                            />
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRejectConfirm(req.id)}
                                className="px-3.5 py-2 rounded-lg bg-error text-on-error text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {lang === 'hi' ? 'अस्वीकृति की पुष्टि करें' : 'Confirm Reject'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectingId(null)}
                                className="px-3 py-2 rounded-lg border border-outline-variant text-xs font-semibold text-on-surface-variant cursor-pointer"
                              >
                                {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. ACTIVE & SUSPENDED OFFICERS */}
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/60 overflow-hidden">
            <div className="px-5 py-4 bg-surface-container-low border-b border-outline-variant/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-primary">
                <Users className="w-4 h-4 text-primary" />
                <span>
                  {lang === 'hi' ? 'विभाग अधिकारी खाते (सक्रिय / निलंबित)' : 'Department Officers'} ({officers.length})
                </span>
              </div>
            </div>

            {officers.length === 0 ? (
              <div className="p-8 text-center text-sm text-on-surface-variant">
                {lang === 'hi' ? 'कोई विभाग अधिकारी पंजीकृत नहीं है।' : 'No officers registered yet.'}
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/40">
                {officers.map((off) => {
                  const isBusy = actionBusyId === off.id;
                  const isSuspendOpen = suspendingId === off.id;
                  return (
                    <div key={off.id} className="p-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-base font-bold text-primary">{off.name}</span>
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                                off.status === 'active'
                                  ? 'bg-primary/10 text-primary border-primary/25'
                                  : 'bg-error-container/60 text-on-error-container border-error/30'
                              }`}
                            >
                              {off.status === 'active'
                                ? lang === 'hi'
                                  ? 'सक्रिय (Active)'
                                  : 'Active'
                                : lang === 'hi'
                                ? 'निलंबित (Suspended)'
                                : 'Suspended'}
                            </span>
                          </div>
                          <div className="text-xs text-on-surface-variant flex flex-wrap gap-x-4 gap-y-1">
                            <span>{off.email}</span>
                            <span>
                              <strong>{lang === 'hi' ? 'विभाग:' : 'Department:'}</strong>{' '}
                              {labelFor(DEPARTMENT_LABELS, off.department, lang)}
                            </span>
                            {off.designation && <span>{off.designation}</span>}
                            {off.employeeId && <span className="font-mono">{off.employeeId}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {off.status === 'active' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setSuspendingId(isSuspendOpen ? null : off.id);
                                setSuspendReason('');
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-error/40 text-error hover:bg-error-container/30 text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <PauseCircle className="w-3.5 h-3.5" />
                              <span>{lang === 'hi' ? 'निलंबित करें' : 'Suspend'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReactivate(off.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <PlayCircle className="w-3.5 h-3.5" />
                              )}
                              <span>{lang === 'hi' ? 'पुनः सक्रिय करें' : 'Reactivate'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isSuspendOpen && (
                        <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/60 flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={suspendReason}
                            onChange={(e) => setSuspendReason(e.target.value)}
                            placeholder={
                              lang === 'hi'
                                ? 'निलंबन का कारण (वैकल्पिक)...'
                                : 'Reason for suspension (optional)...'
                            }
                            className="flex-1 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSuspend(off.id)}
                              className="px-3.5 py-2 rounded-lg bg-error text-on-error text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {lang === 'hi' ? 'निलंबन पुष्टि करें' : 'Confirm Suspend'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setSuspendingId(null)}
                              className="px-3 py-2 rounded-lg border border-outline-variant text-xs font-semibold text-on-surface-variant cursor-pointer"
                            >
                              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. RECENTLY REVIEWED REQUESTS (IF ANY) */}
          {reviewedRequests.length > 0 && (
            <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/60 overflow-hidden">
              <div className="px-5 py-3.5 bg-surface-container-low border-b border-outline-variant/40 flex items-center gap-2 font-display text-sm font-bold text-primary">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {lang === 'hi' ? 'निपटाए गए अनुरोध' : 'Reviewed Access Requests'} ({reviewedRequests.length})
                </span>
              </div>
              <div className="divide-y divide-outline-variant/30">
                {reviewedRequests.map((r) => (
                  <div key={r.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold text-primary">{r.name}</span> ({r.email}) ·{' '}
                      <span>{labelFor(DEPARTMENT_LABELS, r.department, lang)}</span>
                      {r.rejectionReason && (
                        <div className="text-error mt-0.5">
                          {lang === 'hi' ? 'अस्वीकृति कारण:' : 'Rejection reason:'} {r.rejectionReason}
                        </div>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                        r.status === 'Approved'
                          ? 'bg-primary/10 text-primary border-primary/25'
                          : 'bg-error-container/50 text-on-error-container border-error/30'
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. APPROVAL & STATUS AUDIT LOG */}
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/60 overflow-hidden">
            <div className="px-5 py-4 bg-surface-container-low border-b border-outline-variant/40 flex items-center gap-2 font-display text-base font-bold text-primary">
              <History className="w-4 h-4" />
              <span>
                {lang === 'hi' ? 'अधिकारी स्वीकृति एवं स्थिति ऑडिट लॉग' : 'Officer Approval & Status Audit Log'} (
                {auditLog.length})
              </span>
            </div>

            {auditLog.length === 0 ? (
              <div className="p-8 text-center text-sm text-on-surface-variant">
                {lang === 'hi' ? 'अभी कोई ऑडिट प्रविष्टि नहीं है।' : 'No audit entries recorded yet.'}
              </div>
            ) : (
              <div className="divide-y divide-outline-variant/30">
                {auditLog.map((evt) => (
                  <div key={evt.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                            evt.action === 'approved' || evt.action === 'reactivated'
                              ? 'bg-primary/10 text-primary border-primary/25'
                              : 'bg-error-container/50 text-on-error-container border-error/30'
                          }`}
                        >
                          {evt.action}
                        </span>
                        <span className="font-bold text-primary">{evt.targetName}</span>
                        <span className="text-on-surface-variant">({evt.targetEmail})</span>
                        {evt.department && (
                          <span className="text-secondary font-semibold">
                            · {labelFor(DEPARTMENT_LABELS, evt.department, lang)}
                          </span>
                        )}
                      </div>
                      <div className="text-on-surface-variant">
                        {lang === 'hi' ? 'द्वारा:' : 'By:'} <strong>{evt.actorName}</strong> ({evt.actorRole})
                        {evt.reason ? ` — ${evt.reason}` : ''}
                      </div>
                    </div>
                    <div className="text-[11px] text-outline tabular-nums shrink-0">
                      {formatDate(evt.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
