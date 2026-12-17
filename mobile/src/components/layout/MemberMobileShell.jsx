import React from 'react';
import { IonContent, IonHeader, IonPage, IonToolbar } from '@ionic/react';
import SvgIcon from '../common/SvgIcon';
import { useAuth } from '../../context/AuthContext';

const MEMBER_TABS = [
  { key: 'my-pass', label: 'My Pass', icon: 'qr' },
  { key: 'scan-gym', label: 'Scan Gym QR', icon: 'attendance' },
  { key: 'plans', label: 'Plans', icon: 'plans' },
  { key: 'profile', label: 'Profile', icon: 'user' },
];

export default function MemberMobileShell({ activeTab, onSelectTab, children }) {
  const { user } = useAuth();

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <div className="px-4 py-2.5 bg-obsidian text-white flex items-center justify-between">
            <img
              src="/assets/mad-max-logo-dark.svg"
              alt="Mad Max Gym"
              className="h-8 w-auto object-contain"
            />
            <span className="text-[11px] font-mono-num font-semibold text-blue-300 bg-royal/20 border border-royal/40 px-2.5 py-0.5 rounded-full">
              {user?.member?.member_code || user?.member_code || 'Member'}
            </span>
          </div>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <div className="p-4 pb-24 max-w-xl mx-auto">{children}</div>
      </IonContent>

      {/* 4-Tab Thumb-Friendly Member Bottom Bar */}
      <nav
        aria-label="Member navigation"
        className="bg-white border-t border-gray-200 px-2 py-1.5 grid grid-cols-4 gap-1 shrink-0"
      >
        {MEMBER_TABS.map((tab) => {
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
    </IonPage>
  );
}
