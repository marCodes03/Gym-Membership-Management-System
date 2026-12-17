import React, { useEffect, useState } from 'react';
import SvgIcon from '../common/SvgIcon';
import NotificationDrawer from '../drawers/NotificationDrawer';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { STORAGE_KEYS } from '../../services/api';

const NAV_ITEMS = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', roles: ['ADMIN', 'OWNER'] },
  { key: 'members', label: 'Members', icon: 'members', roles: ['ADMIN', 'OWNER', 'STAFF'] },
  { key: 'plans', label: 'Membership Plans', icon: 'plans', roles: ['ADMIN', 'OWNER', 'STAFF'] },
  { key: 'attendance', label: 'Attendance', icon: 'attendance', roles: ['ADMIN', 'OWNER', 'STAFF'] },
  { key: 'staff', label: 'Staff Management', icon: 'staff', roles: ['ADMIN', 'OWNER'] },
  { key: 'settings', label: 'Settings', icon: 'settings', roles: ['ADMIN', 'OWNER'] },
];

export default function AppShell({ activeScreen, onNavigate, pageTitle, headerRight, children }) {
  const { user, logout } = useAuth();
  const { unreadCount, canReceive } = useNotifications();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(STORAGE_KEYS.SIDEBAR_COLLAPSED) === 'true'
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SIDEBAR_COLLAPSED, String(collapsed));
  }, [collapsed]);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role_code));

  const initials = `${user?.first_name?.[0] || ''}${user?.last_name?.[0] || ''}`.toUpperCase() || 'MM';

  return (
    <div className="min-h-screen flex bg-silver text-obsidian">
      {/* Mobile overlay */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-obsidian/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Obsidian Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 bg-obsidian text-white flex flex-col border-r border-white/10 transition-all duration-200 shrink-0 ${
          collapsed ? 'w-16' : 'w-[230px]'
        } ${mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 px-3.5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5 overflow-hidden">
            {collapsed ? (
              <img
                src="/assets/mad-max-icon.svg"
                alt="Mad Max Gym"
                className="w-8 h-8 mx-auto object-contain"
              />
            ) : (
              <img
                src="/assets/mad-max-logo-dark.svg"
                alt="Mad Max Gym"
                className="h-9 w-auto object-contain"
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-md text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <SvgIcon name={collapsed ? 'chevron-right' : 'chevron-left'} size={16} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const isActive = activeScreen === item.key;
            return (
              <button
                key={item.key}
                type="button"
                title={collapsed ? item.label : undefined}
                onClick={() => {
                  onNavigate(item.key);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-royal text-white shadow-sm'
                    : 'text-gray-300 hover:bg-white/10 hover:text-white'
                } ${collapsed ? 'justify-center px-2' : ''}`}
              >
                <SvgIcon name={item.icon} size={18} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Signed-in User Footer */}
        <div className="p-3 border-t border-white/10">
          {!collapsed ? (
            <div className="flex items-center gap-2.5 mb-3 px-1">
              <div className="w-8 h-8 rounded-full bg-royal/25 border border-royal/50 text-royal-light flex items-center justify-center text-xs font-bold shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user?.full_name}</p>
                <p className="text-[11px] text-gray-400 truncate">{user?.role_description}</p>
              </div>
            </div>
          ) : (
            <div
              title={`${user?.full_name} — ${user?.role_description}`}
              className="w-8 h-8 mx-auto mb-3 rounded-full bg-royal/25 border border-royal/50 text-royal-light flex items-center justify-center text-xs font-bold"
            >
              {initials}
            </div>
          )}

          <button
            type="button"
            onClick={() => logout(true)}
            title={collapsed ? 'Sign Out' : undefined}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-gray-300 hover:text-white hover:bg-white/10 transition-colors ${
              collapsed ? 'justify-center px-2' : ''
            }`}
          >
            <SvgIcon name="logout" size={16} />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-gunmetal hover:bg-gray-100"
            >
              <SvgIcon name="dashboard" size={18} />
            </button>
            <h1 className="text-lg font-bold text-obsidian truncate">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3">
            {headerRight}
            {canReceive && (
              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="Open Notification Center"
                className="relative inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-gunmetal hover:bg-gray-100 transition-colors"
              >
                <SvgIcon name="bell" size={19} />
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono-num bg-royal text-white leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-gray-200">
              <span className="text-xs font-semibold text-obsidian">{user?.full_name}</span>
              <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-gray-100 text-gunmetal">
                {user?.role_description}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {canReceive && (
        <NotificationDrawer
          open={notifOpen}
          onClose={() => setNotifOpen(false)}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
