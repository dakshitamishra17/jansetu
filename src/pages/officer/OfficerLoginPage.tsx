import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Landmark,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { CIVIC_DEPARTMENTS, DEPARTMENT_LABELS, labelFor } from '../../constants/civic';
import { PasswordStrengthMeter } from '../../components/PasswordStrengthMeter';
import { LanguageSelector } from '../../components/LanguageSelector';

interface OfficerLoginPageProps {
  onNavigate: (path: string) => void;
}

export function OfficerLoginPage({ onNavigate }: OfficerLoginPageProps) {
  const { lang, t } = useLanguage();
  const { login, user, logout } = useAuth();

  const [mode, setMode] = useState<'login' | 'request'>('login');

  // Sign In state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState<string>(CIVIC_DEPARTMENTS[0]);
  const [showSignInPass, setShowSignInPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Request Officer Access state
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqDepartment, setReqDepartment] = useState<string>(CIVIC_DEPARTMENTS[0]);
  const [reqDesignation, setReqDesignation] = useState('');
  const [reqEmployeeId, setReqEmployeeId] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqPassword, setReqPassword] = useState('');
  const [showReqPass, setShowReqPass] = useState(false);
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqSuccess, setReqSuccess] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(
        lang === 'hi'
          ? 'कृपया एक मान्य आधिकारिक ईमेल पता दर्ज करें।'
          : 'Please enter a valid official email address.'
      );
      return;
    }
    if (!password) {
      setError(lang === 'hi' ? 'पासवर्ड आवश्यक है।' : 'Password is required.');
      return;
    }
    if (!department) {
      setError(lang === 'hi' ? 'कृपया अपना विभाग चुनें।' : 'Please select your department.');
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password, 'officer', department);
      onNavigate('/officer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Officer authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);
    setReqSuccess(null);

    if (reqName.trim().length < 2) {
      setReqError(
        lang === 'hi'
          ? 'कृपया अपना पूरा नाम (कम से कम 2 अक्षर) दर्ज करें।'
          : 'Please enter your full name (at least 2 characters).'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reqEmail.trim())) {
      setReqError(
        lang === 'hi'
          ? 'कृपया मान्य आधिकारिक ईमेल दर्ज करें।'
          : 'Please enter a valid official email address.'
      );
      return;
    }
    if (reqDesignation.trim().length < 2) {
      setReqError(
        lang === 'hi' ? 'कृपया अपना पदनाम दर्ज करें।' : 'Please enter your designation.'
      );
      return;
    }
    if (reqEmployeeId.trim().length < 2) {
      setReqError(
        lang === 'hi' ? 'कृपया अपना कर्मचारी आईडी दर्ज करें।' : 'Please enter your employee ID.'
      );
      return;
    }
    if (reqReason.trim().length < 10) {
      setReqError(
        lang === 'hi'
          ? 'कृपया कम से कम 10 अक्षरों में अनुरोध का कारण लिखें।'
          : 'Please enter a brief reason for access (at least 10 characters).'
      );
      return;
    }
    if (reqPassword && reqPassword.length < 8) {
      setReqError(
        lang === 'hi'
          ? 'वैकल्पिक पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।'
          : 'Optional password must be at least 8 characters if entered.'
      );
      return;
    }

    setReqSubmitting(true);
    try {
      const res = await fetch('/api/officer/request-access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'JANSETU',
        },
        body: JSON.stringify({
          name: reqName.trim(),
          email: reqEmail.trim(),
          department: reqDepartment,
          designation: reqDesignation.trim(),
          employeeId: reqEmployeeId.trim(),
          reason: reqReason.trim(),
          password: reqPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit officer access request.');
      }
      setReqSuccess(
        lang === 'hi'
          ? 'अधिकारी पहुंच अनुरोध "लंबित (Pending)" स्थिति में सहेजा गया है। सुपर एडमिन की स्वीकृति तक आप साइन इन नहीं कर सकते।'
          : 'Access request saved with status "Pending". You cannot sign in until approved by a Super Admin.'
      );
      setReqName('');
      setReqEmail('');
      setReqDesignation('');
      setReqEmployeeId('');
      setReqReason('');
      setReqPassword('');
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setReqSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eff2ec] flex flex-col">
      {/* Darker Distinct Department Officer Portal Header */}
      <header className="bg-[#0e1a15] text-white border-b border-[#253b31] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-lg bg-[#1c3329] text-tertiary-fixed flex items-center justify-center border border-[#325144] shrink-0">
            <Landmark className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-bold tracking-tight flex items-center gap-2 flex-wrap">
              <span>JANSETU</span>
              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed-variant font-bold">
                {lang === 'hi'
                  ? 'विभाग अधिकारी पोर्टल (प्रोटोटाइप)'
                  : 'Department Officer Portal (Prototype)'}
              </span>
            </div>
            <div className="text-[11px] text-[#9eb6a9] truncate">
              {lang === 'hi'
                ? 'विभाग-सीमित शिकायत निवारण कार्यक्षेत्र'
                : 'Department-Scoped Grievance Operations'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <LanguageSelector variant="dark" compact />

          <button
            type="button"
            onClick={() => onNavigate('/signin')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#d1e8d9] hover:text-white hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'भूमिका चुनें' : 'Role Picker'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[560px] bg-surface-container-lowest rounded-xl border border-[#2a4236]/25 shadow-sm overflow-hidden">
          {/* Dark Accent Subheader inside card */}
          <div className="bg-[#15261f] text-white px-6 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-tertiary-fixed shrink-0" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-tertiary-fixed">
                  {lang === 'hi'
                    ? 'विभाग अधिकारी पोर्टल (प्रोटोटाइप)'
                    : 'Department Officer Portal (Prototype)'}
                </div>
                <div className="text-xs text-[#c5d9cd]">
                  {lang === 'hi'
                    ? 'सत्यापित अधिकारी अपने विभाग की शिकायतें देख सकते हैं'
                    : 'Scoped strictly to your approved municipal department'}
                </div>
              </div>
            </div>
          </div>

          {/* Two-tab switch: Officer Sign In | Request Officer Access */}
          <div className="grid grid-cols-2 border-b border-outline-variant/50 bg-surface-container-low" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-3.5 px-3 text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-surface-container-lowest text-primary border-b-2 border-[#15261f]'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {lang === 'hi' ? 'अधिकारी साइन इन' : 'Officer Sign In'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'request'}
              onClick={() => {
                setMode('request');
                setReqError(null);
              }}
              className={`py-3.5 px-3 text-sm font-semibold transition-colors cursor-pointer ${
                mode === 'request'
                  ? 'bg-surface-container-lowest text-primary border-b-2 border-[#15261f]'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {lang === 'hi' ? 'अधिकारी पहुंच अनुरोध' : 'Request Officer Access'}
            </button>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {user && user.role !== 'officer' && (
              <div className="p-3.5 rounded-lg bg-tertiary-fixed/40 border border-outline-variant text-xs text-on-tertiary-fixed-variant space-y-2">
                <p>
                  {lang === 'hi'
                    ? `आप वर्तमान में (${user.email}, भूमिका: ${user.role}) से साइन इन हैं।`
                    : `You are currently signed in as ${user.email} (role: ${user.role}).`}
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="font-bold underline cursor-pointer"
                  >
                    {lang === 'hi' ? 'वर्तमान सत्र साइन आउट करें' : 'Sign out of current session'}
                  </button>
                  {user.role === 'super_admin' && (
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin')}
                      className="font-bold underline cursor-pointer text-primary"
                    >
                      {lang === 'hi' ? 'सुपर एडमिन कार्यक्षेत्र खोलें →' : 'Open Super Admin Workspace →'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* TAB 1: OFFICER SIGN IN */}
            {mode === 'login' && (
              <form onSubmit={handleSignIn} noValidate className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2.5 text-sm text-on-error-container"
                  >
                    <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="officer-email" className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'आधिकारिक ईमेल' : 'Official Email'}
                  </label>
                  <input
                    id="officer-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="water.officer@jansetu.prototype"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label htmlFor="officer-department" className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'आवंटित विभाग' : 'Assigned Department'}
                  </label>
                  <select
                    id="officer-department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  >
                    {CIVIC_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {labelFor(DEPARTMENT_LABELS, dept, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="officer-password" className="block text-xs font-semibold text-primary mb-1.5">
                    {t.authPage.passwordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="officer-password"
                      type={showSignInPass ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignInPass((v) => !v)}
                      aria-label={
                        showSignInPass
                          ? lang === 'hi'
                            ? 'पासवर्ड छिपाएं'
                            : 'Hide password'
                          : lang === 'hi'
                          ? 'पासवर्ड दिखाएं'
                          : 'Show password'
                      }
                      aria-pressed={showSignInPass}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-on-surface-variant hover:text-primary cursor-pointer"
                    >
                      {showSignInPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#15261f] text-white text-sm font-semibold hover:bg-[#1e3227] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  <span>
                    {submitting
                      ? t.authPage.submitting
                      : lang === 'hi'
                      ? 'विभाग कार्यक्षेत्र में साइन इन करें'
                      : 'Sign In to Department Workspace'}
                  </span>
                </button>

                {/* Seeded Prototype Demo Officers */}
                <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/50 space-y-2.5 text-xs">
                  <div className="font-semibold text-primary">
                    {lang === 'hi'
                      ? 'प्रोटोटाइप डेमो विभाग अधिकारी खाते'
                      : 'Prototype Demo Officer Accounts'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEmail('water.officer@jansetu.prototype');
                        setPassword('WaterOfficer@2026');
                        setDepartment('Water Supply & Sewerage');
                        setError(null);
                      }}
                      className="text-left p-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary cursor-pointer space-y-0.5"
                    >
                      <div className="font-bold text-primary">
                        {lang === 'hi' ? 'जल विभाग अधिकारी (डेमो)' : 'Water Officer (Demo)'}
                      </div>
                      <div className="font-mono text-[11px] text-on-surface-variant truncate">
                        water.officer@jansetu.prototype
                      </div>
                      <div className="font-mono text-[11px] text-outline">WaterOfficer@2026</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEmail('roads.officer@jansetu.prototype');
                        setPassword('RoadsOfficer@2026');
                        setDepartment('Roads & Public Works');
                        setError(null);
                      }}
                      className="text-left p-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant hover:border-primary cursor-pointer space-y-0.5"
                    >
                      <div className="font-bold text-primary">
                        {lang === 'hi' ? 'सड़क विभाग अधिकारी (डेमो)' : 'Roads Officer (Demo)'}
                      </div>
                      <div className="font-mono text-[11px] text-on-surface-variant truncate">
                        roads.officer@jansetu.prototype
                      </div>
                      <div className="font-mono text-[11px] text-outline">RoadsOfficer@2026</div>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* TAB 2: REQUEST OFFICER ACCESS */}
            {mode === 'request' && (
              <form onSubmit={handleRequestSubmit} noValidate className="space-y-4">
                <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/60 flex items-start gap-2 text-xs text-on-surface-variant">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>
                    {lang === 'hi'
                      ? 'अनुरोध "लंबित (Pending)" स्थिति में सहेजे जाते हैं। सुपर एडमिन द्वारा स्वीकृत होने तक आप साइन इन नहीं कर सकते।'
                      : 'Requests are saved as "Pending". You cannot sign in until a Super Admin reviews and approves your request.'}
                  </span>
                </div>

                {reqError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2.5 text-sm text-on-error-container"
                  >
                    <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                    <span>{reqError}</span>
                  </div>
                )}

                {reqSuccess && (
                  <div
                    role="status"
                    className="p-3.5 rounded-lg bg-primary/10 border border-primary/30 flex items-start gap-2.5 text-sm text-primary font-medium"
                  >
                    <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <span>{reqSuccess}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="req-name" className="block text-xs font-semibold text-primary mb-1.5">
                      {lang === 'hi' ? 'पूरा नाम *' : 'Full Name *'}
                    </label>
                    <input
                      id="req-name"
                      type="text"
                      required
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      placeholder={lang === 'hi' ? 'जैसे मीरा देशमुख' : 'e.g. Meera Deshmukh'}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div>
                    <label htmlFor="req-email" className="block text-xs font-semibold text-primary mb-1.5">
                      {lang === 'hi' ? 'आधिकारिक ईमेल *' : 'Official Email *'}
                    </label>
                    <input
                      id="req-email"
                      type="email"
                      required
                      value={reqEmail}
                      onChange={(e) => setReqEmail(e.target.value)}
                      placeholder="officer@municipality.gov.in"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="req-dept" className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'विभाग *' : 'Department *'}
                  </label>
                  <select
                    id="req-dept"
                    value={reqDepartment}
                    onChange={(e) => setReqDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  >
                    {CIVIC_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {labelFor(DEPARTMENT_LABELS, dept, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="req-desig" className="block text-xs font-semibold text-primary mb-1.5">
                      {lang === 'hi' ? 'पदनाम *' : 'Designation *'}
                    </label>
                    <input
                      id="req-desig"
                      type="text"
                      required
                      value={reqDesignation}
                      onChange={(e) => setReqDesignation(e.target.value)}
                      placeholder={lang === 'hi' ? 'जैसे सहायक अभियंता' : 'e.g. Assistant Engineer'}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div>
                    <label htmlFor="req-empid" className="block text-xs font-semibold text-primary mb-1.5">
                      {lang === 'hi' ? 'कर्मचारी आईडी *' : 'Employee ID *'}
                    </label>
                    <input
                      id="req-empid"
                      type="text"
                      required
                      value={reqEmployeeId}
                      onChange={(e) => setReqEmployeeId(e.target.value)}
                      placeholder="JS-EMP-2026-105"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="req-reason" className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'पहुंच का कारण *' : 'Reason for Access *'}
                  </label>
                  <textarea
                    id="req-reason"
                    rows={3}
                    required
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    placeholder={
                      lang === 'hi'
                        ? 'अपना वार्ड/ज़ोन कार्यक्षेत्र और शिकायत प्रबंधन आवश्यकता लिखें...'
                        : 'Describe your ward/zone assignment and grievance queue responsibilities...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label htmlFor="req-password" className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi'
                      ? 'प्रारंभिक पासवर्ड सेट करें (वैकल्पिक)'
                      : 'Preferred Initial Password (Optional)'}
                  </label>
                  <div className="relative">
                    <input
                      id="req-password"
                      type={showReqPass ? 'text' : 'password'}
                      value={reqPassword}
                      onChange={(e) => setReqPassword(e.target.value)}
                      placeholder={
                        lang === 'hi'
                          ? 'खाली छोड़ने पर स्वीकृति पर अस्थायी पासवर्ड बनेगा'
                          : 'Leave blank to receive a temporary password upon approval'
                      }
                      className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowReqPass((v) => !v)}
                      aria-label={showReqPass ? 'Hide password' : 'Show password'}
                      aria-pressed={showReqPass}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-on-surface-variant hover:text-primary cursor-pointer"
                    >
                      {showReqPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <PasswordStrengthMeter password={reqPassword} lang={lang} />
                </div>

                <button
                  type="submit"
                  disabled={reqSubmitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#15261f] text-white text-sm font-semibold hover:bg-[#1e3227] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {reqSubmitting
                      ? t.authPage.submitting
                      : lang === 'hi'
                      ? 'अधिकारी पहुंच अनुरोध जमा करें'
                      : 'Submit Officer Access Request'}
                  </span>
                </button>
              </form>
            )}

            {/* Footer Cross-Links */}
            <div className="pt-3 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
              <button
                type="button"
                onClick={() => onNavigate('/auth')}
                className="font-semibold text-primary hover:underline cursor-pointer"
              >
                {lang === 'hi' ? '← नागरिक पोर्टल (/auth)' : '← Citizen Portal (/auth)'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/admin/login')}
                className="font-semibold text-secondary hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'सुपर एडमिन लॉगिन →' : 'Super Admin Login →'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
