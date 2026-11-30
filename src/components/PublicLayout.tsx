import React, { useState } from 'react';
import { Landmark, Menu, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { LanguageSelector } from './LanguageSelector';
import { PWAInstallButton } from './PWAInstallButton';
import { pickLang } from '../i18n/translations';

interface PublicLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export function PublicLayout({ currentPath, onNavigate, children }: PublicLayoutProps) {
  const { lang, t } = useLanguage();
  const { isAuthenticated, user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const workspacePath =
    user?.role === 'super_admin' ? '/admin' : user?.role === 'officer' ? '/officer' : '/dashboard';

  const navLinks = [
    { label: t.nav.home, path: '/' },
    { label: t.nav.services, path: '/services' },
    { label: t.nav.track, path: '/track' },
    { label: t.nav.schemes, path: '/schemes' },
    { label: t.nav.help, path: '/help' },
  ];

  const handleLinkClick = (path: string) => {
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur-md border-b border-outline-variant/50">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleLinkClick('/')}
            className="flex items-center gap-2.5 text-left shrink-0 focus-visible:outline-2 focus-visible:outline-primary rounded-md"
          >
            <span className="w-9 h-9 rounded-lg bg-primary text-tertiary-fixed flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-primary whitespace-nowrap">
              {t.brandName}
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary navigation">
            {navLinks.map((link) => {
              const active = currentPath === link.path;
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => handleLinkClick(link.path)}
                  className={`text-sm font-semibold whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'text-primary border-primary'
                      : 'text-on-surface-variant border-transparent hover:text-primary hover:border-outline-variant'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Dropdown, PWA Install + Primary Auth Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageSelector variant="light" compact />
            <PWAInstallButton compact variant="light" />

            {isAuthenticated ? (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLinkClick(workspacePath)}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.nav.dashboard}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    handleLinkClick('/');
                  }}
                  className="px-3 py-2 rounded-lg border border-outline-variant/70 text-on-surface-variant hover:bg-surface-container text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t.nav.signOut}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleLinkClick('/signin')}
                className="hidden sm:inline-flex px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.nav.signIn}
              </button>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 rounded-lg border border-outline-variant/60 text-primary hover:bg-surface-container cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-outline-variant/40 bg-surface-container-low px-4 py-4 space-y-2">
            {navLinks.map((link) => {
              const active = currentPath === link.path;
              return (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => handleLinkClick(link.path)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    active ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
            <div className="pt-2 border-t border-outline-variant/40 flex flex-col gap-2">
              {isAuthenticated ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleLinkClick(workspacePath)}
                    className="w-full py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold"
                  >
                    {t.nav.dashboard}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      handleLinkClick('/');
                    }}
                    className="w-full py-2.5 rounded-lg border border-outline-variant text-on-surface-variant text-sm font-semibold"
                  >
                    {t.nav.signOut}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleLinkClick('/signin')}
                  className="w-full py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold"
                >
                  {t.nav.signIn}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Dark Green Footer */}
      <footer className="bg-primary text-on-primary border-t border-primary-container pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-lg bg-primary-container text-tertiary-fixed flex items-center justify-center border border-on-primary-container/30">
                <Landmark className="w-5 h-5" />
              </span>
              <div>
                <div className="font-display text-lg font-bold tracking-tight">{t.brandName}</div>
                <div className="text-xs text-primary-fixed-dim">{t.brandTagline}</div>
              </div>
            </div>
            <div className="p-4 rounded-lg bg-primary-container/60 border border-on-primary-container/25 text-xs leading-relaxed text-primary-fixed">
              <strong className="block text-tertiary-fixed mb-1">{t.footer.disclosureTitle}</strong>
              {t.footer.disclosureBody}
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-tertiary-fixed">
              {t.footer.colServices}
            </h3>
            <ul className="space-y-2 text-sm text-primary-fixed">
              <li>
                <button type="button" onClick={() => onNavigate('/services')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.allServices}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/track')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.track}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/schemes')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.schemes}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? '/dashboard/bills' : '/auth')}
                  className="hover:underline text-left cursor-pointer"
                >
                  {t.footer.links.bills}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate(isAuthenticated ? '/dashboard/documents' : '/auth')}
                  className="hover:underline text-left cursor-pointer"
                >
                  {t.footer.links.docs}
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-tertiary-fixed">
              {t.footer.colSupport}
            </h3>
            <ul className="space-y-2 text-sm text-primary-fixed">
              <li>
                <button type="button" onClick={() => onNavigate('/help')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.help}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/signin')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.signIn}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/auth?mode=register')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.register}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/officer/login')} className="hover:underline text-left cursor-pointer text-tertiary-fixed">
                  {lang === 'hi' ? 'विभाग अधिकारी पोर्टल (प्रोटोटाइप)' : 'Department Officer Portal (Prototype)'}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/admin/login')} className="hover:underline text-left cursor-pointer text-tertiary-fixed">
                  {lang === 'hi' ? 'सुपर एडमिन लॉगिन (प्रोटोटाइप)' : 'Super Admin Login (Prototype)'}
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-tertiary-fixed">
              {t.footer.colPolicies}
            </h3>
            <ul className="space-y-2 text-sm text-primary-fixed">
              <li>
                <button type="button" onClick={() => onNavigate('/help')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.privacy}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/help')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.terms}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/help')} className="hover:underline text-left cursor-pointer">
                  {t.footer.links.accessibility}
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-on-primary-container/20">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-primary-fixed-dim">
            <span>{t.footer.copyright}</span>
            <span>{t.prototypeBadge} · EN / हिंदी / मराठी / ಕನ್ನಡ</span>
          </div>
        </div>
      </footer>

      {/* Fixed Bottom Navigation Bar (Public Pages Only) */}
      <nav
        aria-label={pickLang(lang, {
          en: 'Public bottom navigation',
          hi: 'त्वरित सार्वजनिक नेविगेशन',
          mr: 'सार्वजनिक तळ नेव्हिगेशन',
          kn: 'ಸಾರ್ವಜನಿಕ ಕೆಳಗಿನ ನ್ಯಾವಿಗೇಷನ್',
        })}
        className="fixed bottom-0 inset-x-0 z-40 w-full bg-surface border-t border-outline-variant shadow-[0_-4px_16px_rgba(25,29,25,0.08)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto w-full max-w-[640px] grid grid-cols-5 px-1 sm:px-2">
          {[
            { path: '/', icon: 'home', label: t.bottomNav.home },
            { path: '/services', icon: 'apps', label: t.bottomNav.services },
            { path: '/track', icon: 'track_changes', label: t.bottomNav.track },
            { path: '/schemes', icon: 'volunteer_activism', label: t.bottomNav.schemes },
            { path: '/help', icon: 'help', label: t.bottomNav.help },
          ].map((item) => {
            const active =
              item.path === '/'
                ? currentPath === '/'
                : currentPath === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleLinkClick(item.path)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[56px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px] ${
                  active
                    ? 'text-primary font-bold'
                    : 'text-on-surface-variant hover:text-primary font-semibold'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-[2.5px] w-7 rounded-full mb-0.5 transition-colors ${
                    active ? 'bg-secondary' : 'bg-transparent'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`material-symbols-outlined leading-none ${
                    active ? 'is-active text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {item.icon}
                </span>
                <span className="text-[11px] leading-tight tracking-tight truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
