import React, { useState } from 'react';
import { IonContent, IonHeader, IonPage, IonToolbar } from '@ionic/react';
import SvgIcon from '../common/SvgIcon';
import NotificationBell from '../common/NotificationBell';
import MobileNotificationSheet from '../sheets/MobileNotificationSheet';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';

export default function BackofficeMobileShell({ activeTab, onSelectTab, title, children }) {
  const { user } = useAuth();
  const { unreadCount, canReceive } = useNotifications();
  const [notifOpen, setNotifOpen] = useState(false);

  const isStaff = user?.role_code === 'STAFF';

  const tabs = isStaff
    ? [
        { key: 'members', label: 'Members', icon: 'members' },
        { key: 'attendance', label: 'QR Scanner', icon: 'attendance' },
        { key: 'plans', label: 'Plans', icon: 'plans' },
        { key: 'more', label: 'More', icon: 'settings' },
      ]
    : [
        { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
        { key: 'members', label: 'Members', icon: 'members' },
        { key: 'attendance', label: 'QR Scanner', icon: 'attendance' },
        { key: 'more', label: 'More', icon: 'settings' },
      ];

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <div className="px-4 py-2.5 bg-obsidian text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/mad-max-icon.svg"
                alt="Mad Max Gym"
                className="w-7 h-7 object-contain shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-white truncate">{title}</h1>
                <p className="text-[10px] text-gray-300 truncate">{user?.role_description}</p>
              </div>
            </div>

            {canReceive && (
              <NotificationBell unreadCount={unreadCount} onClick={() => setNotifOpen(true)} />
            )}
          </div>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <div className="p-4 pb-24 max-w-2xl mx-auto">{children}</div>
      </IonContent>

      {/* Role-Adaptive 4-Tab Bottom Navigation Bar */}
      <nav
        aria-label="Backoffice navigation"
        className="bg-white border-t border-gray-200 px-2 py-1.5 grid grid-cols-4 gap-1 shrink-0"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectTab(tab.key)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold transition-colors ${
                active ? 'text-royal bg-blue-50/70' : 'text-gunmetal hover:text-obsidian'
              }`}
            >
              <SvgIcon name={tab.icon} size={19} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {canReceive && (
        <MobileNotificationSheet
          open={notifOpen}
          onClose={() => setNotifOpen(false)}
          onNavigate={onSelectTab}
        />
      )}
    </IonPage>
  );
}
