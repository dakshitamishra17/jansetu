import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Language, UserProfile } from '../types';
import { useLanguage } from './LanguageContext';
import {
  clearOfflineLastUser,
  loadOfflineLastUser,
  saveOfflineLastUser,
} from '../utils/offlineCache';

const VALID_LANGUAGES = new Set<Language>(['en', 'hi', 'mr', 'kn']);
function isValidLang(value: unknown): value is Language {
  return typeof value === 'string' && VALID_LANGUAGES.has(value as Language);
}

interface RegisterInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  ward: string;
  city: string;
  state?: string | null;
  consentAccepted: boolean;
  preferredLanguage: Language;
}

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  initializing: boolean;
  isAuthenticated: boolean;
  login: (
    email: string,
    password: string,
    portalType?: 'citizen' | 'officer' | 'super_admin',
    department?: string
  ) => Promise<UserProfile>;
  register: (input: RegisterInput) => Promise<UserProfile>;
  logout: () => Promise<void>;
  updateProfile: (updates: {
    name: string;
    phone?: string;
    ward: string;
    city: string;
    state?: string | null;
    preferredLanguage: Language;
    reducedMotion?: boolean;
  }) => Promise<UserProfile>;
  updateLocation: (state: string | null, city: string | null) => Promise<UserProfile>;
  deleteAccount: () => Promise<void>;
  authFetch: (url: string, options?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState(true);
  const { setLang } = useLanguage();

  // Sync reducedMotion class onto <html>
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', Boolean(user?.reducedMotion));
  }, [user?.reducedMotion]);

  // Restore session from secure HttpOnly cookie (or cached offline user when offline)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', {
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && data.user) {
            setUser(data.user);
            saveOfflineLastUser(data.user);
            if (isValidLang(data.user.preferredLanguage)) {
              setLang(data.user.preferredLanguage);
            }
          }
        } else if (!navigator.onLine) {
          const cached = loadOfflineLastUser();
          if (!cancelled && cached) {
            setUser(cached);
          }
        }
      } catch {
        // Offline or network unreachable: fall back to last cached session for read-only PWA browsing
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          const cached = loadOfflineLastUser();
          if (!cancelled && cached) {
            setUser(cached);
          }
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setLang]);

  const login = useCallback(
    async (
      email: string,
      password: string,
      portalType: 'citizen' | 'officer' | 'super_admin' = 'citizen',
      department?: string
    ): Promise<UserProfile> => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'JANSETU',
        },
        body: JSON.stringify({ email, password, portalType, department }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Sign in failed.');
      }
      setToken(data.token || null);
      setUser(data.user);
      saveOfflineLastUser(data.user);
      if (isValidLang(data.user?.preferredLanguage)) {
        setLang(data.user.preferredLanguage);
      }
      return data.user;
    },
    [setLang]
  );

  const register = useCallback(async (input: RegisterInput): Promise<UserProfile> => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'JANSETU',
      },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Registration failed.');
    }
    setToken(data.token || null);
    setUser(data.user);
    saveOfflineLastUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'JANSETU' },
      });
    } catch {
      // ignore network error during offline logout
    } finally {
      clearOfflineLastUser();
      setToken(null);
      setUser(null);
    }
  }, []);

  const authFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const headers = new Headers(options.headers);
      headers.set('X-Requested-With', 'JANSETU');
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
      if (options.body && !isFormData && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, {
        ...options,
        credentials: 'include',
        headers,
      });
      if (res.status === 401) {
        clearOfflineLastUser();
        setToken(null);
        setUser(null);
      }
      return res;
    },
    [token]
  );

  const updateProfile = useCallback(
    async (updates: {
      name: string;
      phone?: string;
      ward: string;
      city: string;
      state?: string | null;
      preferredLanguage: Language;
      reducedMotion?: boolean;
    }): Promise<UserProfile> => {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not update profile.');
      }
      setUser(data.user);
      saveOfflineLastUser(data.user);
      if (isValidLang(data.user.preferredLanguage)) {
        setLang(data.user.preferredLanguage);
      }
      return data.user;
    },
    [authFetch, setLang]
  );

  const updateLocation = useCallback(
    async (state: string | null, city: string | null): Promise<UserProfile> => {
      const res = await authFetch('/api/auth/location', {
        method: 'PATCH',
        body: JSON.stringify({ state, city }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not save location.');
      }
      setUser(data.user);
      saveOfflineLastUser(data.user);
      return data.user;
    },
    [authFetch]
  );

  const deleteAccount = useCallback(async () => {
    const res = await authFetch('/api/profile', { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not delete account.');
    }
    clearOfflineLastUser();
    setToken(null);
    setUser(null);
  }, [authFetch]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initializing,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        updateProfile,
        updateLocation,
        deleteAccount,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
