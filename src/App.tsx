import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PublicLayout } from './components/PublicLayout';
import { DashboardLayout } from './components/DashboardLayout';
import { OfflineBanner } from './components/OfflineBanner';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { loadOfflineDashboard, saveOfflineDashboard } from './utils/offlineCache';
import { HomePage } from './pages/public/HomePage';
import { ServicesPage } from './pages/public/ServicesPage';
import { TrackPage } from './pages/public/TrackPage';
import { SchemesPage } from './pages/public/SchemesPage';
import { HelpPage } from './pages/public/HelpPage';
import { AuthPage } from './pages/public/AuthPage';
import { SignInRolePickerPage } from './pages/public/SignInRolePickerPage';
import { OverviewPage } from './pages/dashboard/OverviewPage';
import { ComplaintsPage } from './pages/dashboard/ComplaintsPage';
import { BillsPage } from './pages/dashboard/BillsPage';
import { DocumentsPage } from './pages/dashboard/DocumentsPage';
import { SettingsPage } from './pages/dashboard/SettingsPage';
import { SearchPage } from './pages/dashboard/SearchPage';
import { NotificationsView, SavedResultsView } from './pages/dashboard/DashboardSubPages';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminWorkspace } from './pages/admin/AdminWorkspace';
import { OfficerLoginPage } from './pages/officer/OfficerLoginPage';
import type { DashboardResponse } from './types';

function parseLocation() {
  const path = window.location.pathname || '/';
  const search = new URLSearchParams(window.location.search);
  return { path, search };
}

function AppRouter() {
  const [{ path, search }, setLoc] = useState(parseLocation);
  const { isAuthenticated, initializing, user, authFetch } = useAuth();
  const { lang, t } = useLanguage();
  const isOnline = useOnlineStatus();

  const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setLoc({ path: url.pathname, search: url.searchParams });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPopState = () => setLoc(parseLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!isAuthenticated || !user) return;
      if (!navigator.onLine) {
        const cached = loadOfflineDashboard(user.id);
        if (cached) {
          setDashboardData(cached.data);
          setDashError(null);
        } else if (!silent) {
          setDashError(t.offline.bannerBody);
        }
        if (!silent) setDashLoading(false);
        return;
      }

      if (!silent) {
        setDashLoading(true);
        setDashError(null);
      }
      try {
        const res = await authFetch('/api/dashboard');
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load dashboard.');
        }
        setDashboardData(data);
        saveOfflineDashboard(user.id, data);
      } catch (err) {
        const cached = loadOfflineDashboard(user.id);
        if (cached) {
          setDashboardData(cached.data);
          setDashError(null);
        } else if (!silent) {
          setDashError(err instanceof Error ? err.message : 'Unable to reach dashboard API.');
        }
      } finally {
        if (!silent) setDashLoading(false);
      }
    },
    [isAuthenticated, user, authFetch, t.offline.bannerBody]
  );

  useEffect(() => {
    if (isAuthenticated) {
      loadDashboard();
    } else {
      setDashboardData(null);
      setDashError(null);
    }
  }, [isAuthenticated, loadDashboard]);

  // Background polling on Citizen Overview every 10 seconds when online
  useEffect(() => {
    if (!isAuthenticated || !isOnline || (path !== '/dashboard' && path !== '/dashboard/')) return;
    const timer = window.setInterval(() => {
      loadDashboard(true);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, isOnline, path, loadDashboard]);

  // Show clean session restoration loading state on refresh
  if (initializing) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-3 text-sm text-on-surface-variant">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <span>
          {lang === 'hi' ? 'जनसेतु सत्र लोड हो रहा है...' : 'Restoring JANSETU session...'}
        </span>
      </div>
    );
  }

  // Dedicated Department Officer Portal Routes (isolated darker layout)
  if (path === '/officer/login') {
    const view =
      isAuthenticated && user?.role === 'officer' ? (
        <AdminWorkspace onNavigate={navigate} />
      ) : (
        <OfficerLoginPage onNavigate={navigate} />
      );
    return (
      <>
        <OfflineBanner />
        {view}
      </>
    );
  }

  if (path === '/officer' || path.startsWith('/officer/')) {
    const view = !isAuthenticated ? (
      <OfficerLoginPage onNavigate={navigate} />
    ) : (
      <AdminWorkspace onNavigate={navigate} />
    );
    return (
      <>
        <OfflineBanner />
        {view}
      </>
    );
  }

  // Dedicated Super Admin Routes (isolated layout)
  if (path === '/admin/login') {
    const view =
      isAuthenticated && user?.role === 'super_admin' ? (
        <AdminWorkspace initialTab="queue" superAdminOnly onNavigate={navigate} />
      ) : (
        <AdminLoginPage onNavigate={navigate} />
      );
    return (
      <>
        <OfflineBanner />
        {view}
      </>
    );
  }

  if (path === '/admin/officers') {
    const view = !isAuthenticated ? (
      <AdminLoginPage onNavigate={navigate} />
    ) : (
      <AdminWorkspace initialTab="officers" superAdminOnly onNavigate={navigate} />
    );
    return (
      <>
        <OfflineBanner />
        {view}
      </>
    );
  }

  if (path === '/admin' || path.startsWith('/admin/')) {
    const view = !isAuthenticated ? (
      <AdminLoginPage onNavigate={navigate} />
    ) : (
      <AdminWorkspace initialTab="queue" superAdminOnly onNavigate={navigate} />
    );
    return (
      <>
        <OfflineBanner />
        {view}
      </>
    );
  }

  // Guard /dashboard routes for unauthenticated visitors
  if (path.startsWith('/dashboard') && !isAuthenticated) {
    const nextPath = `${path}${search.toString() ? `?${search.toString()}` : ''}`;
    return (
      <>
        <OfflineBanner />
        <PublicLayout currentPath="/auth" onNavigate={navigate}>
          <AuthPage initialMode="login" redirectPath={nextPath} onNavigate={navigate} />
        </PublicLayout>
      </>
    );
  }

  // Logged-in Citizen Dashboard shell
  if (path.startsWith('/dashboard') && isAuthenticated) {
    let content: React.ReactNode;

    switch (path) {
      case '/dashboard':
      case '/dashboard/':
        content = (
          <OverviewPage
            data={dashboardData}
            loading={dashLoading}
            error={dashError}
            onRetry={() => loadDashboard()}
            onNavigate={navigate}
          />
        );
        break;
      case '/dashboard/complaints':
        content = (
          <ComplaintsPage
            complaints={dashboardData?.complaints ?? []}
            loading={dashLoading}
            onRefreshDashboard={() => loadDashboard(true)}
            initialComplaintId={search.get('id')}
          />
        );
        break;
      case '/dashboard/track':
        content = <TrackPage embeddedInDashboard />;
        break;
      case '/dashboard/bills':
        content = (
          <BillsPage
            savedAnalyses={dashboardData?.savedAnalyses ?? []}
            reminders={dashboardData?.reminders ?? []}
            loading={dashLoading}
            onRefreshDashboard={() => loadDashboard(true)}
            onNavigate={navigate}
            initialAnalysisId={search.get('id')}
          />
        );
        break;
      case '/dashboard/documents':
        content = (
          <DocumentsPage
            savedAnalyses={dashboardData?.savedAnalyses ?? []}
            loading={dashLoading}
            onRefreshDashboard={() => loadDashboard(true)}
            onNavigate={navigate}
            initialAnalysisId={search.get('id')}
          />
        );
        break;
      case '/dashboard/schemes':
        content = <SchemesPage onNavigate={navigate} embeddedInDashboard />;
        break;
      case '/dashboard/saved':
        content = (
          <SavedResultsView
            data={dashboardData}
            loading={dashLoading}
            onRefresh={() => loadDashboard()}
            onNavigate={navigate}
          />
        );
        break;
      case '/dashboard/notifications':
        content = (
          <NotificationsView
            data={dashboardData}
            loading={dashLoading}
            onRefresh={() => loadDashboard()}
            onNavigate={navigate}
          />
        );
        break;
      case '/dashboard/help':
        content = <HelpPage embeddedInDashboard />;
        break;
      case '/dashboard/settings':
        content = (
          <SettingsPage
            onNavigate={navigate}
            dashboardStats={dashboardData?.stats ?? null}
          />
        );
        break;
      case '/dashboard/search':
        content = (
          <SearchPage
            complaints={dashboardData?.complaints ?? []}
            complaintsLoading={dashLoading}
            initialQuery={search.get('q') || ''}
            onNavigate={navigate}
          />
        );
        break;
      default:
        content = (
          <OverviewPage
            data={dashboardData}
            loading={dashLoading}
            error={dashError}
            onRetry={() => loadDashboard()}
            onNavigate={navigate}
          />
        );
    }

    return (
      <>
        <OfflineBanner />
        <DashboardLayout
          currentPath={path === '/dashboard/' ? '/dashboard' : path}
          unreadNotifications={dashboardData?.stats.unreadNotifications ?? 0}
          onNavigate={(nextPath) => {
            if (
              nextPath === '/dashboard' ||
              nextPath === '/dashboard/saved' ||
              nextPath === '/dashboard/complaints' ||
              nextPath === '/dashboard/notifications'
            ) {
              loadDashboard(true);
            }
            navigate(nextPath);
          }}
        >
          {content}
        </DashboardLayout>
      </>
    );
  }

  // Public Website Routes
  let publicContent: React.ReactNode;
  switch (path) {
    case '/services':
      publicContent = <ServicesPage onNavigate={navigate} />;
      break;
    case '/track':
      publicContent = <TrackPage />;
      break;
    case '/schemes':
      publicContent = <SchemesPage onNavigate={navigate} />;
      break;
    case '/help':
      publicContent = <HelpPage />;
      break;
    case '/signin': {
      if (isAuthenticated) {
        const dest =
          user?.role === 'super_admin'
            ? '/admin'
            : user?.role === 'officer'
            ? '/officer'
            : '/dashboard';
        publicContent = (
          <div className="max-w-[540px] mx-auto px-4 pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-center space-y-4">
            <p className="text-sm text-on-surface-variant">
              {lang === 'hi' ? 'आप पहले से साइन इन हैं।' : 'You are already signed in.'}
            </p>
            <button
              type="button"
              onClick={() => navigate(dest)}
              className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer"
            >
              {user?.role === 'super_admin'
                ? lang === 'hi'
                  ? 'सुपर एडमिन कार्यक्षेत्र'
                  : 'Super Admin Workspace'
                : user?.role === 'officer'
                ? lang === 'hi'
                  ? 'विभाग अधिकारी कार्यक्षेत्र'
                  : 'Officer Workspace'
                : t.nav.dashboard}
            </button>
          </div>
        );
      } else {
        publicContent = <SignInRolePickerPage onNavigate={navigate} />;
      }
      break;
    }
    case '/auth': {
      const mode = search.get('mode') === 'register' ? 'register' : 'login';
      const nextPath = search.get('next') || '/dashboard';
      if (isAuthenticated) {
        const dest =
          user?.role === 'super_admin'
            ? '/admin'
            : user?.role === 'officer'
            ? '/officer'
            : nextPath;
        publicContent = (
          <div className="max-w-[540px] mx-auto px-4 pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-center space-y-4">
            <p className="text-sm text-on-surface-variant">
              {lang === 'hi' ? 'आप पहले से साइन इन हैं।' : 'You are already signed in.'}
            </p>
            <button
              type="button"
              onClick={() => navigate(dest)}
              className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer"
            >
              {user?.role === 'super_admin'
                ? lang === 'hi'
                  ? 'सुपर एडमिन कार्यक्षेत्र'
                  : 'Super Admin Workspace'
                : user?.role === 'officer'
                ? lang === 'hi'
                  ? 'विभाग अधिकारी कार्यक्षेत्र'
                  : 'Officer Workspace'
                : t.nav.dashboard}
            </button>
          </div>
        );
      } else {
        publicContent = (
          <AuthPage initialMode={mode} redirectPath={nextPath} onNavigate={navigate} />
        );
      }
      break;
    }
    case '/':
    default:
      publicContent = <HomePage onNavigate={navigate} />;
      break;
  }

  return (
    <>
      <OfflineBanner />
      <PublicLayout currentPath={path} onNavigate={navigate}>
        {publicContent}
      </PublicLayout>
    </>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </LanguageProvider>
  );
}
