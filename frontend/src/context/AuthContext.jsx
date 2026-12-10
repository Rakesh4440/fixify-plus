import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../services/api.js';
import { clearToken, decodeToken, getToken, saveToken } from '../services/session.js';
import { disconnectSocket } from '../services/socket.js';
import { LISTING_ROLES } from '../lib/utils.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    const stored = getToken();
    return stored && decodeToken(stored) ? stored : null;
  });
  // Optimistic user from the JWT so the UI renders immediately; replaced by /auth/me.
  const [user, setUser] = useState(() => (token ? decodeToken(token) : null));
  const [status, setStatus] = useState(token ? 'loading' : 'guest');

  const applySession = useCallback((data) => {
    if (!data?.token) return;
    saveToken(data.token);
    setToken(data.token);
    setUser(data.user || decodeToken(data.token));
    setStatus('authenticated');
  }, []);

  const logout = useCallback((message) => {
    clearToken();
    disconnectSocket();
    // React Router applies navigations inside startTransition. Clearing the session in a
    // transition too means a navigate() in the same event commits together with it, so
    // signing out from a protected page goes where the caller sends it, not to /login.
    startTransition(() => {
      setToken(null);
      setUser(null);
      setStatus('guest');
    });
    if (message) toast.info(message);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) return null;
    try {
      const data = await api('/auth/me');
      setUser(data.user);
      setStatus('authenticated');
      return data.user;
    } catch (err) {
      if (err.status === 401 || err.status === 403) logout();
      else setStatus('authenticated'); // network hiccup — keep the optimistic session
      return null;
    }
  }, [logout]);

  // Validate the stored session on first load.
  useEffect(() => {
    if (token) refreshUser();
    else if (getToken()) clearToken(); // stored token was expired
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Any API call that finds the session revoked/expired logs the user out.
  useEffect(() => {
    const onExpired = (event) => {
      if (getToken()) logout(event.detail?.message || 'Your session has ended. Please sign in again.');
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [logout]);

  // Keep multiple tabs in sync.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== 'token') return;
      if (!event.newValue) logout();
      else {
        setToken(event.newValue);
        setUser(decodeToken(event.newValue));
        refreshUser();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [logout, refreshUser]);

  const login = useCallback(
    async (email, password) => {
      const data = await api('/auth/login', { method: 'POST', body: { email, password }, token: null });
      applySession(data);
      return data.user;
    },
    [applySession]
  );

  const register = useCallback(
    async (form) => {
      const data = await api('/auth/register', { method: 'POST', body: form, token: null });
      applySession(data);
      return data.user;
    },
    [applySession]
  );

  const loginWithToken = useCallback(
    async (newToken) => {
      saveToken(newToken);
      setToken(newToken);
      setUser(decodeToken(newToken));
      return refreshUser();
    },
    [refreshUser]
  );

  const value = useMemo(() => {
    const role = user?.role;
    return {
      user,
      token,
      status,
      isAuthenticated: Boolean(user && token),
      isAdmin: role === 'admin',
      canPostListings: LISTING_ROLES.includes(role),
      hasRole: (...roles) => roles.includes(role),
      login,
      register,
      logout,
      refreshUser,
      applySession,
      loginWithToken,
      setUser
    };
  }, [user, token, status, login, register, logout, refreshUser, applySession, loginWithToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
