import React, { useEffect, useState } from 'react';
import { IonApp } from '@ionic/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ToastProvider } from './context/ToastContext';
import { STORAGE_KEYS } from './services/api';
import MemberMobileShell from './components/layout/MemberMobileShell';
import BackofficeMobileShell from './components/layout/BackofficeMobileShell';
import {
  MobileForgotPasswordPage,
  MobileLoginPage,
  MobileRegisterPage,
} from './pages/auth/MobileAuthPages';
import MobileMemberTabs from './pages/member/MobileMemberTabs';
import MobileBackofficeTabs from './pages/backoffice/MobileBackofficeTabs';

const BACKOFFICE_TITLES = {
  dashboard: 'Dashboard',
  members: 'Members',
  attendance: 'QR Scanner',
  plans: 'Membership Plans',
  more: 'More & Settings',
};

const MEMBER_ALLOWED_TABS = ['my-pass', 'scan-gym', 'plans', 'profile'];
const BACKOFFICE_ALLOWED_TABS = {
  ADMIN: ['dashboard', 'members', 'attendance', 'plans', 'more'],
  OWNER: ['dashboard', 'members', 'attendance', 'plans', 'more'],
  STAFF: ['members', 'attendance', 'plans', 'more'],
};

function MobileRouter() {
  const { user, booting, isAuthenticated } = useAuth();
  const [authView, setAuthView] = useState('login');
  const [pendingEmail, setPendingEmail] = useState('');
  const [memberTab, setMemberTab] = useState('my-pass');
  const [backofficeTab, setBackofficeTab] = useState('dashboard');

  useEffect(() => {
    if (!user) return;
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_SCREEN);
    if (user.role_code === 'MEMBER') {
      const target = MEMBER_ALLOWED_TABS.includes(saved) ? saved : 'my-pass';
      setMemberTab(target);
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SCREEN, target);
    } else {
      const allowed = BACKOFFICE_ALLOWED_TABS[user.role_code] || ['members'];
      const fallback = user.role_code === 'STAFF' ? 'members' : 'dashboard';
      const target = allowed.includes(saved) ? saved : fallback;
      setBackofficeTab(target);
      localStorage.setItem(STORAGE_KEYS.ACTIVE_SCREEN, target);
    }
  }, [user]);

  const selectMemberTab = (tab) => {
    setMemberTab(tab);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SCREEN, tab);
  };

  const selectBackofficeTab = (tab) => {
    const allowed = BACKOFFICE_ALLOWED_TABS[user?.role_code] || ['members'];
    if (!allowed.includes(tab)) return;
    setBackofficeTab(tab);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SCREEN, tab);
  };

  const navigateAuth = (view, state = {}) => {
    setPendingEmail(state.pendingEmail || '');
    setAuthView(view);
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-obsidian flex flex-col items-center justify-center gap-3 text-white">
        <img src="/assets/mad-max-logo-dark.svg" alt="Mad Max Gym" className="h-11 w-auto" />
        <p className="text-xs text-gray-300">Starting Mad Max Gym Mobile...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    if (authView === 'register') {
      return <MobileRegisterPage initialEmail={pendingEmail} onNavigateAuth={navigateAuth} />;
    }
    if (authView === 'forgot-password') {
      return <MobileForgotPasswordPage onNavigateAuth={navigateAuth} />;
    }
    return <MobileLoginPage onNavigateAuth={navigateAuth} />;
  }

  if (user.role_code === 'MEMBER') {
    return (
      <MemberMobileShell activeTab={memberTab} onSelectTab={selectMemberTab}>
        <MobileMemberTabs activeTab={memberTab} />
      </MemberMobileShell>
    );
  }

  return (
    <BackofficeMobileShell
      activeTab={backofficeTab}
      onSelectTab={selectBackofficeTab}
      title={BACKOFFICE_TITLES[backofficeTab] || 'Mad Max Gym'}
    >
      <MobileBackofficeTabs activeTab={backofficeTab} onNavigate={selectBackofficeTab} />
    </BackofficeMobileShell>
  );
}

export default function App() {
  return (
    <IonApp>
      <ToastProvider>
        <AuthProvider>
          <NotificationProvider>
            <MobileRouter />
          </NotificationProvider>
        </AuthProvider>
      </ToastProvider>
    </IonApp>
  );
}
