import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { PasswordStrengthMeter } from '../../components/PasswordStrengthMeter';
import { StateCityPicker } from '../../components/StateCityPicker';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  redirectPath?: string;
  onNavigate: (path: string) => void;
  embeddedInDashboard?: boolean;
}

export function AuthPage({
  initialMode = 'login',
  redirectPath = '/dashboard',
  onNavigate,
  embeddedInDashboard = false,
}: AuthPageProps) {
  const { lang, t } = useLanguage();
  const { login, register } = useAuth();
  const isOnline = useOnlineStatus();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [ward, setWard] = useState('');
  const [city, setCity] = useState('');
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prototype Forgot Password state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm' | 'done'>('request');
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [demoResetCodeIssued, setDemoResetCodeIssued] = useState<string | null>(null);
  const [resetCodeInput, setResetCodeInput] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(
        lang === 'hi'
          ? 'कृपया एक मान्य ईमेल पता दर्ज करें।'
          : 'Please enter a valid email address.'
      );
      return;
    }

    if (mode === 'login') {
      if (!password) {
        setError(lang === 'hi' ? 'कृपया अपना पासवर्ड दर्ज करें।' : 'Please enter your password.');
        return;
      }
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError(
          lang === 'hi'
            ? 'कृपया अपना पूरा नाम (कम से कम 2 अक्षर) दर्ज करें।'
            : 'Please enter your full name (at least 2 characters).'
        );
        return;
      }
      if (phone.trim() && !/^[+0-9()\-\s]{7,20}$/.test(phone.trim())) {
        setError(
          lang === 'hi'
            ? 'कृपया मान्य फ़ोन नंबर दर्ज करें या इसे खाली छोड़ें।'
            : 'Please enter a valid phone number (7–20 digits) or leave it blank.'
        );
        return;
      }
      if (password.length < 8) {
        setError(
          lang === 'hi'
            ? 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।'
            : 'Password must be at least 8 characters.'
        );
        return;
      }
      if (password !== confirmPassword) {
        setError(lang === 'hi' ? 'दोनों पासवर्ड मेल नहीं खाते।' : 'Passwords do not match.');
        return;
      }
      if (!consentAccepted) {
        setError(
          lang === 'hi'
            ? 'खाता बनाने के लिए प्रोटोटाइप प्रकटीकरण और शर्तों को स्वीकार करना आवश्यक है।'
            : 'Please accept the prototype disclosure and terms of use to register.'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(trimmedEmail, password, 'citizen');
      } else {
        await register({
          name: name.trim(),
          email: trimmedEmail,
          phone: phone.trim(),
          password,
          confirmPassword,
          ward: ward.trim(),
          city: city.trim(),
          state: selectedState,
          consentAccepted,
          preferredLanguage: lang,
        });
      }
      onNavigate(redirectPath || '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSignIn = async () => {
    if (!isOnline || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await login('citizen.demo@jansetu.prototype', 'CitizenDemo@2026', 'citizen');
      onNavigate(redirectPath || '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo Mode sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setDemoNotice(null);
    setDemoResetCodeIssued(null);

    const targetEmail = resetEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setResetError(
        lang === 'hi' ? 'कृपया मान्य ईमेल दर्ज करें।' : 'Please enter a valid email address.'
      );
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'JANSETU',
        },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not initiate prototype password reset.');
      }
      setDemoNotice(data.prototypeNotice || null);
      setDemoResetCodeIssued(data.demoResetCode || null);
      setResetStep('confirm');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Unable to start password reset.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (!resetCodeInput.trim()) {
      setResetError(
        lang === 'hi' ? 'कृपया प्रोटोटाइप रीसेट कोड दर्ज करें।' : 'Please enter the prototype reset code.'
      );
      return;
    }
    if (resetNewPass.length < 8) {
      setResetError(
        lang === 'hi'
          ? 'नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।'
          : 'New password must be at least 8 characters.'
      );
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setResetError(
        lang === 'hi' ? 'नया पासवर्ड और पुष्टि मेल नहीं खाते।' : 'Passwords do not match.'
      );
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'JANSETU',
        },
        body: JSON.stringify({
          email: resetEmail.trim(),
          resetCode: resetCodeInput.trim(),
          newPassword: resetNewPass,
          confirmPassword: resetConfirmPass,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reset password.');
      }
      setResetSuccess(
        lang === 'hi'
          ? 'नागरिक पासवर्ड सफलतापूर्वक बदल दिया गया है। अब आप नए पासवर्ड से साइन इन कर सकते हैं।'
          : data.message || 'Password updated. You can now sign in with your new password.'
      );
      setResetStep('done');
      setEmail(resetEmail.trim());
      setPassword('');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div
      className={
        embeddedInDashboard
          ? 'space-y-4'
          : 'max-w-[560px] mx-auto px-4 sm:px-6 pt-10 pb-[calc(5.5rem+env(safe-area-inset-bottom))] space-y-4'
      }
    >
      {/* Top Role Picker Bar */}
      {!embeddedInDashboard && (
        <div
          className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-surface-container-low border border-outline-variant/60"
          role="navigation"
          aria-label={lang === 'hi' ? 'पोर्टल भूमिका चयन' : 'Portal role selector'}
        >
          <button
            type="button"
            aria-current="page"
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-primary text-on-primary text-xs sm:text-sm font-semibold shadow-xs cursor-default"
          >
            <User className="w-4 h-4 shrink-0" />
            <span>{lang === 'hi' ? 'मैं एक नागरिक हूँ' : 'I am a Citizen'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/officer/login')}
            className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-primary text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <Building2 className="w-4 h-4 shrink-0" />
            <span>{lang === 'hi' ? 'मैं विभाग अधिकारी हूँ' : 'I am a Department Officer'}</span>
          </button>
        </div>
      )}

      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/60 overflow-hidden">
        {/* Tabs: Sign In | Create Account */}
        <div className="grid grid-cols-2 border-b border-outline-variant/40 bg-surface-container-low" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-3.5 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-surface-container-lowest text-primary border-b-2 border-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {t.authPage.signInTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setForgotOpen(false);
              setError(null);
            }}
            className={`py-3.5 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-surface-container-lowest text-primary border-b-2 border-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {lang === 'hi' ? 'खाता बनाएं' : 'Create Account'}
          </button>
        </div>

        {/* Forgot Password Prototype Reset View */}
        {mode === 'login' && forgotOpen ? (
          <div className="p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {lang === 'hi'
                    ? 'प्रोटोटाइप डेमो पासवर्ड रीसेट'
                    : 'Prototype Demo Password Reset'}
                </span>
              </div>
              <h1 className="font-display text-2xl font-bold text-primary">
                {lang === 'hi' ? 'नागरिक पासवर्ड रीसेट करें' : 'Reset Citizen Password'}
              </h1>
              <p className="text-sm text-on-surface-variant">
                {lang === 'hi'
                  ? 'प्रोटोटाइप मोड में कोई वास्तविक ईमेल नहीं भेजा जाता। सत्यापन कोड यहीं स्क्रीन पर दिखाया जाएगा।'
                  : 'In prototype mode, no real email is sent. A short-lived demo reset code is shown directly below.'}
              </p>
            </div>

            {resetError && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2.5 text-sm text-on-error-container"
              >
                <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                <span>{resetError}</span>
              </div>
            )}

            {demoNotice && demoResetCodeIssued && (
              <div className="p-4 rounded-lg bg-tertiary-fixed/50 border border-outline-variant text-xs text-on-tertiary-fixed-variant space-y-2">
                <div className="font-bold">{demoNotice}</div>
                <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-container-lowest px-3 py-2 rounded border border-outline-variant/60">
                  <span className="font-mono text-sm font-bold text-primary">
                    {demoResetCodeIssued}
                  </span>
                  <button
                    type="button"
                    onClick={() => setResetCodeInput(demoResetCodeIssued)}
                    className="px-2.5 py-1 rounded bg-primary text-on-primary text-xs font-semibold cursor-pointer"
                  >
                    {lang === 'hi' ? 'कोड भरें' : 'Use Code'}
                  </button>
                </div>
              </div>
            )}

            {resetStep === 'request' && (
              <form onSubmit={handleRequestResetCode} noValidate className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-semibold text-primary mb-1.5">
                    {t.authPage.emailLabel}
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder={t.authPage.emailPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                  >
                    {resetLoading
                      ? lang === 'hi'
                        ? 'कोड बन रहा है...'
                        : 'Generating...'
                      : lang === 'hi'
                      ? 'डेमो रीसेट कोड प्राप्त करें'
                      : 'Get Prototype Reset Code'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotOpen(false);
                      setResetError(null);
                    }}
                    className="py-2.5 px-4 rounded-lg border border-outline-variant text-sm font-semibold text-on-surface-variant hover:bg-surface-container cursor-pointer"
                  >
                    {lang === 'hi' ? 'वापस' : 'Back'}
                  </button>
                </div>
              </form>
            )}

            {resetStep === 'confirm' && (
              <form onSubmit={handleConfirmReset} noValidate className="space-y-4">
                <div>
                  <label htmlFor="reset-code" className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'प्रोटोटाइप रीसेट कोड' : 'Prototype Reset Code'}
                  </label>
                  <input
                    id="reset-code"
                    type="text"
                    required
                    value={resetCodeInput}
                    onChange={(e) => setResetCodeInput(e.target.value)}
                    placeholder="JS-RST-XXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm font-mono focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label htmlFor="reset-new-pass" className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'नया पासवर्ड' : 'New Password'}
                  </label>
                  <div className="relative">
                    <input
                      id="reset-new-pass"
                      type={showResetPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={resetNewPass}
                      onChange={(e) => setResetNewPass(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPass((v) => !v)}
                      aria-label={showResetPass ? 'Hide password' : 'Show password'}
                      aria-pressed={showResetPass}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-on-surface-variant hover:text-primary cursor-pointer"
                    >
                      {showResetPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <PasswordStrengthMeter password={resetNewPass} lang={lang} />
                </div>

                <div>
                  <label htmlFor="reset-confirm-pass" className="block text-xs font-semibold text-primary mb-1.5">
                    {t.authPage.confirmPasswordLabel}
                  </label>
                  <input
                    id="reset-confirm-pass"
                    type={showResetPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={resetConfirmPass}
                    onChange={(e) => setResetConfirmPass(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                  >
                    {resetLoading
                      ? lang === 'hi'
                        ? 'सहेजा जा रहा है...'
                        : 'Updating...'
                      : lang === 'hi'
                      ? 'नया पासवर्ड सहेजें'
                      : 'Set New Password'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResetStep('request');
                      setResetError(null);
                    }}
                    className="py-2.5 px-4 rounded-lg border border-outline-variant text-sm font-semibold text-on-surface-variant cursor-pointer"
                  >
                    {lang === 'hi' ? 'वापस' : 'Back'}
                  </button>
                </div>
              </form>
            )}

            {resetStep === 'done' && (
              <div className="space-y-4">
                <div
                  role="status"
                  className="p-4 rounded-lg bg-primary/10 border border-primary/25 flex items-start gap-2.5 text-sm text-primary font-medium"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{resetSuccess}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(false);
                    setResetStep('request');
                    setResetCodeInput('');
                    setResetNewPass('');
                    setResetConfirmPass('');
                    setDemoNotice(null);
                    setDemoResetCodeIssued(null);
                  }}
                  className="w-full py-2.5 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container cursor-pointer"
                >
                  {lang === 'hi' ? 'साइन इन पर वापस जाएं' : 'Return to Sign In'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-secondary">{t.authPage.kicker}</div>
              <h1 className="font-display text-2xl font-bold text-primary">
                {mode === 'login' ? t.authPage.signInTitle : t.authPage.registerTitle}
              </h1>
              <p className="text-sm text-on-surface-variant">
                {mode === 'login' ? t.authPage.signInSubtitle : t.authPage.registerSubtitle}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2.5 text-sm text-on-error-container"
              >
                <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label htmlFor="citizen-name" className="block text-xs font-semibold text-primary mb-1.5">
                  {t.authPage.nameLabel}
                </label>
                <input
                  id="citizen-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.authPage.namePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm text-on-surface focus:outline-none focus:border-primary"
                />
              </div>
            )}

            <div>
              <label htmlFor="citizen-email" className="block text-xs font-semibold text-primary mb-1.5">
                {t.authPage.emailLabel}
              </label>
              <input
                id="citizen-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.authPage.emailPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="citizen-phone" className="block text-xs font-semibold text-primary mb-1.5">
                    {lang === 'hi' ? 'फ़ोन नंबर (वैकल्पिक)' : 'Phone Number (Optional)'}
                  </label>
                  <input
                    id="citizen-phone"
                    type="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={lang === 'hi' ? '+91 98XXXXXXXX' : '+91 98XXXXXXXX'}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="citizen-ward" className="block text-xs font-semibold text-primary mb-1.5">
                      {lang === 'hi' ? 'वार्ड या क्षेत्र (वैकल्पिक)' : 'Ward or Area (Optional)'}
                    </label>
                    <input
                      id="citizen-ward"
                      type="text"
                      maxLength={120}
                      value={ward}
                      onChange={(e) => setWard(e.target.value)}
                      placeholder={t.authPage.wardPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label htmlFor="citizen-city" className="block text-xs font-semibold text-primary mb-1.5">
                      {t.authPage.cityLabel}
                    </label>
                    <input
                      id="citizen-city"
                      type="text"
                      maxLength={80}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder={t.authPage.cityPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm text-on-surface focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>

                {/* Optional State & City Picker Step */}
                <div className="rounded-lg bg-surface-container-low border border-outline-variant/60 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-semibold text-primary">
                          {t.locationField.optionalSectionTitle}
                        </div>
                        <p className="text-[11px] text-on-surface-variant">
                          {selectedState
                            ? `${selectedState}${city ? ` · ${city}` : ''}`
                            : t.locationField.optionalSectionDesc}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {showLocationPicker && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowLocationPicker(false);
                          }}
                          className="px-2.5 py-1 rounded border border-outline-variant text-[11px] font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
                        >
                          {t.locationField.skipBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowLocationPicker((v) => !v)}
                        className="px-3 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary hover:border-primary cursor-pointer"
                      >
                        {showLocationPicker
                          ? t.searchPage.closePickerBtn
                          : selectedState
                          ? t.locationField.changeBtn
                          : t.locationField.stateLabel}
                      </button>
                    </div>
                  </div>

                  {showLocationPicker && (
                    <StateCityPicker
                      selectedState={selectedState}
                      selectedCity={city}
                      defaultOpen
                      compactHeader
                      onSelectLocation={(nextState, nextCity) => {
                        setSelectedState(nextState);
                        if (nextCity !== undefined) {
                          setCity(nextCity);
                        }
                      }}
                      onDone={() => setShowLocationPicker(false)}
                    />
                  )}
                </div>
              </>
            )}

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="citizen-password" className="block text-xs font-semibold text-primary">
                  {t.authPage.passwordLabel}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotOpen(true);
                      setResetStep('request');
                      setResetEmail(email.trim());
                      setResetError(null);
                      setError(null);
                    }}
                    className="text-xs font-semibold text-secondary hover:underline cursor-pointer"
                  >
                    {lang === 'hi' ? 'पासवर्ड भूल गए?' : 'Forgot Password?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="citizen-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.authPage.passwordPlaceholder}
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm text-on-surface focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? lang === 'hi'
                        ? 'पासवर्ड छिपाएं'
                        : 'Hide password'
                      : lang === 'hi'
                      ? 'पासवर्ड दिखाएं'
                      : 'Show password'
                  }
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-on-surface-variant hover:text-primary cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {mode === 'register' && <PasswordStrengthMeter password={password} lang={lang} />}
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="citizen-confirm-password" className="block text-xs font-semibold text-primary mb-1.5">
                    {t.authPage.confirmPasswordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="citizen-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t.authPage.confirmPasswordPlaceholder}
                      className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm text-on-surface focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      aria-pressed={showConfirmPassword}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-on-surface-variant hover:text-primary cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-on-surface-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-outline-variant text-primary focus:ring-primary"
                  />
                  <span>{t.authPage.consentLabel}</span>
                </label>

                <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/50 flex items-center gap-2 text-xs text-on-surface-variant">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                  <span>{t.authPage.citizenOnlyNote}</span>
                </div>
              </>
            )}

            {!isOnline && (
              <div className="p-3 rounded-lg bg-secondary/10 border border-secondary/30 text-xs font-semibold text-secondary">
                {t.offline.readOnlyHint}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !isOnline}
              className="w-full py-2.5 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {mode === 'login' ? <Lock className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              <span>
                {submitting
                  ? t.authPage.submitting
                  : mode === 'login'
                  ? t.authPage.signInBtn
                  : t.authPage.registerBtn}
              </span>
            </button>

            {mode === 'login' && (
              <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/60 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-primary">
                    {t.demoMode.title}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEmail('citizen.demo@jansetu.prototype');
                        setPassword('CitizenDemo@2026');
                        setError(null);
                      }}
                      className="px-2.5 py-1 rounded bg-surface-container-lowest border border-outline-variant text-primary font-semibold hover:bg-surface-container cursor-pointer"
                    >
                      {lang === 'hi' ? 'विवरण भरें' : 'Fill Credentials'}
                    </button>
                    <button
                      type="button"
                      disabled={submitting || !isOnline}
                      onClick={handleDemoSignIn}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-secondary text-on-secondary font-semibold hover:bg-secondary/90 disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t.demoMode.buttonLabel}</span>
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-on-surface-variant">{t.demoMode.subtitle}</p>
                <div className="font-mono text-[11px] text-outline">
                  citizen.demo@jansetu.prototype / CitizenDemo@2026
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
              <span>{lang === 'hi' ? 'विभाग अधिकारी हैं?' : 'Department Officer?'}</span>
              <button
                type="button"
                onClick={() => onNavigate('/officer/login')}
                className="font-semibold text-primary hover:underline cursor-pointer"
              >
                {lang === 'hi' ? 'अधिकारी पोर्टल पर जाएं →' : 'Department Officer Portal →'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
