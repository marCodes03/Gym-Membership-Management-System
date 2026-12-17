import React, { useEffect, useState } from 'react';
import { AuthProvider, getDefaultScreenForRole, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { STORAGE_KEYS } from './services/api';
import AppShell from './components/layout/AppShell';
import MemberPortalShell from './components/layout/MemberPortalShell';
import LoginPage from './pages/LoginPage';
import PublicRegisterPage from './pages/PublicRegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import DashboardPage from './pages/DashboardPage';
import StaffManagementPage from './pages/StaffManagementPage';
import MembershipPlansPage from './pages/MembershipPlansPage';
import MembersPage from './pages/MembersPage';
import AttendancePage from './pages/AttendancePage';
import SettingsPage from './pages/SettingsPage';
import MemberPortalPage from './pages/MemberPortalPage';

const ROLE_ALLOWED_SCREENS = {
  ADMIN: ['dashboard', 'members', 'plans', 'attendance', 'staff', 'settings'],
  OWNER: ['dashboard', 'members', 'plans', 'attendance', 'staff', 'settings'],
  STAFF: ['members', 'plans', 'attendance'],
  MEMBER: ['member-portal'],
};

const PAGE_TITLES = {
  dashboard: 'Dashboard',
  members: 'Members',
  plans: 'Membership Plans',
  attendance: 'Attendance',
  staff: 'Staff Management',
  settings: 'Settings',
  'member-portal': 'Member Portal',
};

function getInitialAuthView() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/login';
  if (path === '/register') return 'register';
  if (path === '/forgot-password') return 'forgot-password';
  return 'login';
}

function RouterView() {
  const { user, booting, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [authView, setAuthView] = useState(getInitialAuthView);
  const [pendingOtpEmail, setPendingOtpEmail] = useState('');
  const [activeScreen, setActiveScreen] = useState(
    () => localStorage.getItem(STORAGE_KEYS.ACTIVE_SCREEN) || 'dashboard'
  );

  // Sync browser back/forward on auth routes
  useEffect(() => {
    const onPopState = () => {
      if (!isAuthenticated) {
        setAuthView(getInitialAuthView());
      } else if (user?.role_code === 'MEMBER') {
        const currentPath = window.location.pathname.replace(/\/+$/, '');
        if (currentPath === '/plans') {
          showToast('warning', 'Access restricted: Gym Members cannot view the backoffice plans manager.');
          window.history.replaceState({}, '', '/member-portal');
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isAuthenticated, user, showToast]);

  // Enforce 4-role screen authorization whenever user changes
  useEffect(() => {
    if (!user) return;
    const allowed = ROLE_ALLOWED_SCREENS[user.role_code] || ['member-portal'];
    const currentPath = window.location.pathname.replace(/\/+$/, '');
    if (user.role_code === 'MEMBER' && currentPath === '/plans') {
      showToast('warning', 'Access restricted: Gym Members cannot view the backoffice plans manager.');
    }
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_SCREEN);
    const target = allowed.includes(saved) ? saved : getDefaultScreenForRole(user.role_code);
    setActiveScreen(target);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SCREEN, target);
    const desiredPath = `/${target}`;
    if (window.location.pathname !== desiredPath) {
      window.history.replaceState({}, '', desiredPath);
    }
  }, [user, showToast]);

  const navigateAuth = (view, state = {}) => {
    setPendingOtpEmail(state.pendingEmail || '');
    setAuthView(view);
    const path = view === 'login' ? '/login' : `/${view}`;
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
  };

  const navigateApp = (screen) => {
    if (!user) return;
    const allowed = ROLE_ALLOWED_SCREENS[user.role_code] || [];
    if (!allowed.includes(screen)) return;
    setActiveScreen(screen);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SCREEN, screen);
    window.history.pushState({}, '', `/${screen}`);
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-obsidian flex flex-col items-center justify-center gap-4 text-white">
        <img src="/assets/mad-max-logo-dark.svg" alt="Mad Max Gym" className="h-12 w-auto" />
        <p className="text-xs text-gray-400 tracking-wide">Verifying your session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (authView === 'register') {
      return (
        <PublicRegisterPage
          initialEmail={pendingOtpEmail}
          onNavigateAuth={navigateAuth}
        />
      );
    }
    if (authView === 'forgot-password') {
      return <ForgotPasswordPage onNavigateAuth={navigateAuth} />;
    }
    return <LoginPage onNavigateAuth={navigateAuth} />;
  }

  // Dedicated Member Portal Shell (UD-006)
  if (user.role_code === 'MEMBER') {
    return (
      <MemberPortalShell>
        <MemberPortalPage />
      </MemberPortalShell>
    );
  }

  // Backoffice Shell (ADMIN, OWNER, STAFF)
  const renderBackofficeScreen = () => {
    switch (activeScreen) {
      case 'staff':
        return <StaffManagementPage />;
      case 'plans':
        return <MembershipPlansPage />;
      case 'members':
        return <MembersPage />;
      case 'attendance':
        return <AttendancePage onNavigate={navigateApp} />;
      case 'settings':
        return <SettingsPage />;
      case 'dashboard':
      default:
        return <DashboardPage onNavigate={navigateApp} />;
    }
  };

  return (
    <AppShell
      activeScreen={activeScreen}
      onNavigate={navigateApp}
      pageTitle={PAGE_TITLES[activeScreen] || 'Mad Max Gym'}
    >
      {renderBackofficeScreen()}
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <NotificationProvider>
          <RouterView />
        </NotificationProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
