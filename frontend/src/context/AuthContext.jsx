import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../services/api';
import { authService } from '../services/auth.service';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function getDefaultScreenForRole(roleCode) {
  if (roleCode === 'ADMIN' || roleCode === 'OWNER') return 'dashboard';
  if (roleCode === 'STAFF') return 'members';
  return 'member-portal';
}

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem(STORAGE_KEYS.TOKEN) || null);
  const [booting, setBooting] = useState(Boolean(localStorage.getItem(STORAGE_KEYS.TOKEN)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_SCREEN);
    setToken(null);
    setUser(null);
  }, []);

  const establishSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(STORAGE_KEYS.TOKEN, nextToken);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(
    (showMessage = true) => {
      clearSession();
      if (showMessage) {
        showToast('info', 'You have been signed out safely.');
      }
    },
    [clearSession, showToast]
  );

  // Live session validation on boot (US-AUTH-06)
  useEffect(() => {
    let active = true;
    async function verifyBootSession() {
      if (!token) {
        setBooting(false);
        return;
      }
      try {
        const res = await authService.getMe();
        if (!active) return;
        const freshUser = res.data.user;
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(freshUser));
        setUser(freshUser);
      } catch (_err) {
        if (!active) return;
        clearSession();
        showToast('warning', 'Your session has expired or your account status changed. Please sign in again.');
      } finally {
        if (active) setBooting(false);
      }
    }
    verifyBootSession();
    return () => {
      active = false;
    };
  }, [token, clearSession, showToast]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        booting,
        isAuthenticated: Boolean(user && token),
        establishSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
