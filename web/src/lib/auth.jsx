import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { get, post } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, company: null, subscription: null });

  const refresh = useCallback(async () => {
    try {
      const data = await get('/auth/me');
      setState({ loading: false, user: data.user, company: data.company, subscription: data.subscription });
      return data;
    } catch {
      setState({ loading: false, user: null, company: null, subscription: null });
      return null;
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const login = useCallback(async (email, password) => {
    const data = await post('/auth/login', { email, password });
    await refresh();
    return data;
  }, [refresh]);

  const register = useCallback(async (payload) => {
    const data = await post('/auth/register', payload);
    await refresh();
    return data;
  }, [refresh]);

  const logout = useCallback(async () => {
    try { await post('/auth/logout'); } catch { /* ignore */ }
    setState({ loading: false, user: null, company: null, subscription: null });
  }, []);

  const value = useMemo(
    () => ({ ...state, refresh, login, register, logout }),
    [state, refresh, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
