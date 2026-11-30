import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Landmark,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { LanguageSelector } from '../../components/LanguageSelector';

interface AdminLoginPageProps {
  onNavigate: (path: string) => void;
}

export function AdminLoginPage({ onNavigate }: AdminLoginPageProps) {
  const { lang, t } = useLanguage();
  const { login, user, logout } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(
        lang === 'hi'
          ? 'कृपया मान्य सुपर एडमिन ईमेल पता दर्ज करें।'
          : 'Please enter a valid Super Admin email address.'
      );
      return;
    }
    if (!password) {
      setError(lang === 'hi' ? 'पासवर्ड आवश्यक है।' : 'Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password, 'super_admin');
      onNavigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Super Admin authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Super Admin Top Header */}
      <header className="bg-primary text-on-primary border-b border-primary-container px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-lg bg-primary-container text-tertiary-fixed flex items-center justify-center border border-on-primary-container/30 shrink-0">
            <Landmark className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="font-display text-base font-bold tracking-tight flex items-center gap-2 flex-wrap">
              <span>JANSETU</span>
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed-variant font-bold">
                {lang === 'hi' ? 'सुपर एडमिन' : 'Super Admin'}
              </span>
            </div>
            <div className="text-[11px] text-primary-fixed-dim truncate">
              {lang === 'hi'
                ? 'अधिकारी अनुमोदन एवं पूर्ण सिस्टम कार्यक्षेत्र · प्रोटोटाइप'
                : 'Officer Approvals & Multi-Department Oversight · Prototype'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <LanguageSelector variant="dark" compact />

          <button
            type="button"
            onClick={() => onNavigate('/signin')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-fixed hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'hi' ? 'भूमिका चुनें' : 'Role Picker'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[480px] bg-surface-container-lowest rounded-xl border border-outline-variant/60 p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
              <ShieldAlert className="w-4 h-4" />
              <span>
                {lang === 'hi'
                  ? 'केवल डेटाबेस-अधिकृत सुपर एडमिन'
                  : 'Database-Assigned Super Administrators Only'}
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-primary">
              {lang === 'hi' ? 'सुपर एडमिन साइन इन' : 'Super Admin Sign In'}
            </h1>
            <p className="text-sm text-on-surface-variant">
              {lang === 'hi'
                ? 'अधिकारी पहुंच अनुरोध स्वीकृत करने और सभी विभागों की शिकायतें देखने के लिए साइन इन करें।'
                : 'Sign in to review officer access requests, manage department accounts, and oversee all departments.'}
            </p>
          </div>

          {user && user.role !== 'super_admin' && (
            <div className="p-3.5 rounded-lg bg-tertiary-fixed/40 border border-outline-variant text-xs text-on-tertiary-fixed-variant space-y-2">
              <p>
                {lang === 'hi'
                  ? `आप वर्तमान में (${user.email}, भूमिका: ${user.role}) से लॉग इन हैं।`
                  : `You are currently signed in as ${user.email} (role: ${user.role}).`}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => logout()}
                  className="font-bold underline cursor-pointer"
                >
                  {lang === 'hi' ? 'वर्तमान सत्र से साइन आउट करें' : 'Sign out of current session'}
                </button>
                {user.role === 'officer' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/officer')}
                    className="font-bold underline cursor-pointer text-primary"
                  >
                    {lang === 'hi' ? 'अधिकारी कार्यक्षेत्र पर जाएं →' : 'Go to Officer Workspace →'}
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-error-container/50 border border-error/30 flex items-start gap-2.5 text-sm text-on-error-container"
            >
              <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="superadmin-email" className="block text-xs font-semibold text-primary mb-1.5">
                {lang === 'hi' ? 'सुपर एडमिन ईमेल' : 'Super Admin Email'}
              </label>
              <input
                id="superadmin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="superadmin.demo@jansetu.prototype"
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="superadmin-password" className="block text-xs font-semibold text-primary mb-1.5">
                {t.authPage.passwordLabel}
              </label>
              <div className="relative">
                <input
                  id="superadmin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-lg bg-surface-container-low border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-on-surface-variant hover:text-primary cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>
                {submitting
                  ? t.authPage.submitting
                  : lang === 'hi'
                  ? 'सुपर एडमिन कार्यक्षेत्र खोलें'
                  : 'Sign In to Super Admin Workspace'}
              </span>
            </button>
          </form>

          <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/50 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-primary">
                {lang === 'hi' ? 'प्रोटोटाइप डेमो सुपर एडमिन खाता' : 'Prototype Demo Super Admin Account'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setEmail('superadmin.demo@jansetu.prototype');
                  setPassword('SuperAdminDemo@2026');
                  setError(null);
                }}
                className="px-2.5 py-1 rounded bg-surface-container-lowest border border-outline-variant text-primary font-semibold hover:bg-surface-container cursor-pointer"
              >
                {lang === 'hi' ? 'विवरण भरें' : 'Fill Demo Super Admin'}
              </button>
            </div>
            <div className="font-mono text-[11px] text-on-surface-variant">
              superadmin.demo@jansetu.prototype / SuperAdminDemo@2026
            </div>
          </div>

          <div className="pt-2 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
            <button
              type="button"
              onClick={() => onNavigate('/officer/login')}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              {lang === 'hi' ? '← विभाग अधिकारी पोर्टल' : '← Department Officer Portal'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/auth')}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              {lang === 'hi' ? 'नागरिक पोर्टल →' : 'Citizen Portal →'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
