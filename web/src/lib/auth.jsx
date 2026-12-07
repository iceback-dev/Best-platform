import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (companyId) => {
    try {
      const data = await api(`/auth/me${companyId ? `?company_id=${companyId}` : ''}`);
      setMe(data);
      if (data.company) localStorage.setItem('ib_company', String(data.company.id));
      return data;
    } catch (err) {
      if (err.status === 401) setMe(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const login = async (email, password) => {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    setMe(data);
    if (data.company) localStorage.setItem('ib_company', String(data.company.id));
    return data;
  };

  const register = async (payload) => {
    const data = await api('/auth/register', { method: 'POST', body: payload });
    setMe(data);
    if (data.company) localStorage.setItem('ib_company', String(data.company.id));
    return data;
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setMe(null);
    localStorage.removeItem('ib_company');
  };

  const switchCompany = async (id) => {
    localStorage.setItem('ib_company', String(id));
    await load(id);
  };

  const value = useMemo(() => ({
    me,
    loading,
    user: me?.user || null,
    company: me?.company || null,
    companies: me?.companies || [],
    plan: me?.plan || null,
    usage: me?.usage || null,
    unread: me?.unread || 0,
    login,
    register,
    logout,
    refresh: load,
    switchCompany,
  }), [me, loading, load]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
