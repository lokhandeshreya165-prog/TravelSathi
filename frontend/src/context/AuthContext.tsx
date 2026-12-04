import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { UserMe } from '../types/api';

interface AuthContextValue {
  user: UserMe | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserMe>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    role: 'TOURIST' | 'BUSINESS_OWNER';
  }) => Promise<{ user: UserMe; dev_verification_token?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserMe | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('ts_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<UserMe>('/users/me');
      setUser(res.data);
    } catch {
      localStorage.removeItem('ts_access_token');
      localStorage.removeItem('ts_refresh_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<UserMe> => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('ts_access_token', res.data.access_token);
    localStorage.setItem('ts_refresh_token', res.data.refresh_token);
    const me = await api.get<UserMe>('/users/me');
    setUser(me.data);
    return me.data;
  };

  const register = async (payload: {
    email: string;
    password: string;
    full_name: string;
    role: 'TOURIST' | 'BUSINESS_OWNER';
  }) => {
    const res = await api.post('/auth/register', payload);
    localStorage.setItem('ts_access_token', res.data.access_token);
    localStorage.setItem('ts_refresh_token', res.data.refresh_token);
    const me = await api.get<UserMe>('/users/me');
    setUser(me.data);
    return { user: me.data, dev_verification_token: res.data.dev_verification_token };
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    localStorage.removeItem('ts_access_token');
    localStorage.removeItem('ts_refresh_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
