import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bookmark,
  FileText,
  HelpCircle,
  Home,
  Landmark,
  LayoutGrid,
  LogOut,
  Menu,
  Radar,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { VoiceMicButton } from './VoiceControls';
import { AssistantWidget } from './AssistantWidget';
import { LanguageSelector } from './LanguageSelector';
import { PWAInstallButton } from './PWAInstallButton';
import { OnboardingTour } from './OnboardingTour';

interface DashboardLayoutProps {
  currentPath: string;
  unreadNotifications: number;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export function DashboardLayout({
  currentPath,
  unreadNotifications,
  onNavigate,
  children,
}: DashboardLayoutProps) {
  const { lang, t } = useLanguage();
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Show 4-step onboarding tour automatically for first-time citizen visitors
  useEffect(() => {
    if (!user || user.role !== 'citizen') return;
    const storageKey = `jansetu_onboarding_done_${user.id}`;
    try {
      if (!localStorage.getItem(storageKey)) {
        setTourOpen(true);
      }
    } catch {
      // ignore localStorage issues
    }
  }, [user]);

  const handleCloseTour = () => {
    setTourOpen(false);
    if (user) {
      try {
        localStorage.setItem(`jansetu_onboarding_done_${user.id}`, '1');
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (currentPath !== '/dashboard/search') {
          onNavigate('/dashboard/search');
        } else {
          searchInputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentPath, onNavigate]);

  const mainNav = [
    { path: '/dashboard', label: t.dashboard.navItems.overview, icon: LayoutGrid },
    { path: '/dashboard/complaints', label: t.dashboard.navItems.complaints, icon: AlertTriangle },
    { path: '/dashboard/track', label: t.dashboard.navItems.track, icon: Radar },
    { path: '/dashboard/bills', label: t.dashboard.navItems.bills, icon: Receipt },
    { path: '/dashboard/documents', label: t.dashboard.navItems.documents, icon: FileText },
    { path: '/dashboard/schemes', label: t.dashboard.navItems.schemes, icon: ShieldCheck },
    { path: '/dashboard/saved', label: t.dashboard.navItems.saved, icon: Bookmark },
  ];

  const systemNav = [
    {
      path: '/dashboard/notifications',
      label: t.dashboard.navItems.notifications,
      icon: Bell,
      badge: unreadNotifications > 0 ? unreadNotifications : null,
    },
    { path: '/dashboard/help', label: t.dashboard.navItems.help, icon: HelpCircle, badge: null },
    { path: '/dashboard/settings', label: t.dashboard.navItems.settings, icon: Settings, badge: null },
  ];

  const allNavItems = [...mainNav, ...systemNav];
  const currentNav =
    currentPath === '/dashboard/search'
      ? { path: '/dashboard/search', label: t.searchPage.crumbLabel, icon: Search }
      : allNavItems.find((item) => item.path === currentPath) || mainNav[0];

  const filteredQuickJump = searchQuery.trim()
    ? allNavItems.filter((item) =>
        item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : [];

  const handleNav = (path: string) => {
    setDrawerOpen(false);
    setSearchQuery('');
    setSearchFocused(false);
    onNavigate(path);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between select-none">
      <div className="flex flex-col flex-1 min-h-0">
        {/* Sidebar Brand Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-outline-variant/30 bg-surface-container-low shrink-0">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-primary-container text-tertiary-fixed flex items-center justify-center border border-outline-variant/40 shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div className="flex flex-col leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-lg font-bold tracking-tight text-primary">
                  JANSETU
                </span>
                <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface-container-high text-on-surface-variant font-semibold border border-outline-variant/50">
                  {t.prototypeBadge}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant">
                {t.brandSub}
              </span>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded text-on-surface-variant hover:bg-surface-container-high"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Lists */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-3 pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
              {t.dashboard.sidebarMain}
            </span>
          </div>
          <nav className="space-y-1 flex flex-col" aria-label="Main dashboard navigation">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const active = currentPath === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            <div className="pt-4 pb-1 px-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                {t.dashboard.sidebarSystem}
              </span>
            </div>

            {systemNav.map((item) => {
              const Icon = item.icon;
              const active = currentPath === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge !== null && (
                    <span className="px-1.5 py-0.5 rounded text-[11px] bg-secondary text-on-secondary font-semibold tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom User Card & Sign Out */}
      <div className="p-3 border-t border-outline-variant/30 bg-surface-container-low space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-surface-container border border-outline-variant/40">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <User className="w-4 h-4 text-on-primary" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold truncate text-on-surface">
                {user?.name}
              </span>
              <span className="text-[11px] text-on-surface-variant truncate">
                {user?.role === 'super_admin'
                  ? lang === 'hi'
                    ? 'सुपर एडमिन'
                    : 'Super Admin'
                  : user?.role === 'officer'
                  ? lang === 'hi'
                    ? 'विभाग अधिकारी'
                    : 'Department Officer'
                  : t.dashboard.citizenBadge}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              onNavigate('/');
            }}
            title={t.nav.signOut}
            aria-label={t.nav.signOut}
            className="p-1.5 rounded-md text-on-surface-variant hover:text-error hover:bg-surface-container-high transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>{t.nav.home}</span>
          </button>
          {user?.role === 'citizen' && (
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setTourOpen(true);
              }}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-semibold text-primary hover:bg-surface-container transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.onboarding.replayBtn}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-72 bg-surface-container-low border-r border-outline-variant/40 z-40 flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-inverse-surface/40 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-surface-container-low border-r border-outline-variant/40 z-10 flex flex-col">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="lg:pl-72 flex flex-col min-h-screen">
        {/* Top Dashboard Header */}
        <header className="sticky top-0 h-16 bg-surface/95 backdrop-blur-md border-b border-outline-variant/30 z-30 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-outline-variant/60 text-primary hover:bg-surface-container shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant shrink-0 truncate">
              <button
                type="button"
                onClick={() => handleNav('/')}
                className="hover:text-primary cursor-pointer"
              >
                {t.dashboard.portalCrumb}
              </button>
              <span className="text-outline-variant">/</span>
              <span className="hidden sm:inline">{t.dashboard.dashboardCrumb}</span>
              <span className="hidden sm:inline text-outline-variant">/</span>
              <span className="text-on-surface font-bold truncate">{currentNav.label}</span>
            </div>

            {/* Search Input (clicking/tapping navigates to /dashboard/search) */}
            <div className="relative flex-1 max-w-md hidden md:flex items-center gap-2 ml-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onClick={() => {
                    if (currentPath !== '/dashboard/search') {
                      handleNav('/dashboard/search');
                    }
                  }}
                  onFocus={() => {
                    setSearchFocused(true);
                    if (currentPath !== '/dashboard/search') {
                      handleNav('/dashboard/search');
                    }
                  }}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    if (currentPath !== '/dashboard/search') {
                      onNavigate(`/dashboard/search?q=${encodeURIComponent(val)}`);
                    }
                  }}
                  placeholder={t.dashboard.searchPlaceholder}
                  className="w-full pl-9 pr-14 py-1.5 bg-surface-container-low border border-outline-variant/60 rounded-lg text-on-surface placeholder:text-outline text-sm focus:outline-none focus:border-primary cursor-pointer"
                />
                <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-surface-container-high border border-outline-variant/70 text-[10px] text-on-surface-variant font-semibold pointer-events-none">
                  Ctrl+K
                </kbd>
              </div>
              <VoiceMicButton
                lang={lang}
                compact
                onTranscript={(spoken) => {
                  onNavigate(`/dashboard/search?q=${encodeURIComponent(spoken)}`);
                }}
              />

              {searchFocused && filteredQuickJump.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-surface-container-lowest border border-outline-variant/70 rounded-lg shadow-lg py-1 z-50">
                  {filteredQuickJump.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.path}
                        type="button"
                        onMouseDown={() => handleNav(item.path)}
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-sm text-on-surface hover:bg-surface-container text-left cursor-pointer"
                      >
                        <Icon className="w-4 h-4 text-primary" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Mobile Search Button */}
            <button
              type="button"
              onClick={() => handleNav('/dashboard/search')}
              aria-label={t.searchPage.crumbLabel}
              className="md:hidden p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-outline-variant/40 cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            {/* Language Dropdown */}
            <LanguageSelector variant="light" compact />
            <PWAInstallButton compact variant="light" />

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => handleNav('/dashboard/notifications')}
              aria-label={t.dashboard.navItems.notifications}
              className="relative p-2 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface border border-outline-variant/40 cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary ring-2 ring-surface" />
              )}
            </button>

            {(user?.role === 'super_admin' || user?.role === 'officer') && (
              <button
                type="button"
                onClick={() => handleNav(user.role === 'super_admin' ? '/admin' : '/officer')}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-tertiary-fixed/60 border border-outline-variant text-xs font-semibold text-primary hover:bg-tertiary-fixed transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {user.role === 'super_admin'
                    ? lang === 'hi'
                      ? 'सुपर एडमिन डेस्क'
                      : 'Super Admin Desk'
                    : lang === 'hi'
                    ? 'अधिकारी डेस्क'
                    : 'Officer Desk'}
                </span>
              </button>
            )}

            {/* User Profile Pill */}
            <button
              type="button"
              onClick={() => handleNav('/dashboard/settings')}
              className="flex items-center gap-2.5 pl-3 border-l border-outline-variant/40 cursor-pointer text-left"
            >
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-sm font-semibold text-on-surface leading-tight">
                  {user?.name}
                </span>
                <span className="text-[11px] text-on-surface-variant">
                  {user?.ward || user?.city || t.dashboard.wardNotSet}
                </span>
              </div>
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
                <User className="w-4 h-4 text-on-primary" />
              </div>
            </button>

            {/* Visible Sign Out Button */}
            <button
              type="button"
              onClick={async () => {
                await logout();
                onNavigate('/');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant/70 text-xs font-semibold text-on-surface-variant hover:text-error hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.nav.signOut}</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 pb-20 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Floating JANSETU Grounded Assistant */}
      <AssistantWidget onNavigate={handleNav} />

      {/* 4-Step Citizen Onboarding Tour */}
      <OnboardingTour open={tourOpen} onClose={handleCloseTour} onNavigate={handleNav} />
    </div>
  );
}
