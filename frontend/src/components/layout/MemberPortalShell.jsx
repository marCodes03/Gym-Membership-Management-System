import React from 'react';
import SvgIcon from '../common/SvgIcon';
import { useAuth } from '../../context/AuthContext';

export default function MemberPortalShell({ children }) {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-silver flex flex-col">
      <header className="bg-obsidian text-white border-b border-white/10 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/mad-max-logo-dark.svg"
              alt="Mad Max Gym"
              className="h-9 w-auto object-contain"
            />
            <span className="hidden sm:inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-royal/20 text-blue-300 border border-royal/40">
              Member Portal
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-white">{user?.full_name}</p>
              {(user?.member?.member_code || user?.member_code) && (
                <p className="text-[11px] font-mono-num text-gray-400">
                  {user?.member?.member_code || user?.member_code}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => logout(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-200 bg-white/10 hover:bg-white/15 transition-colors"
            >
              <SvgIcon name="logout" size={15} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6">{children}</main>
    </div>
  );
}
