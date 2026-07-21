import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../utils/api';
import { isTokenExpired } from '../utils/tokenExpiry';

const TOKEN_STORAGE_KEY = 'codesync:authToken';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  // isReady distinguishes "still figuring out if there's a valid session"
  // from "confirmed logged out" - ProtectedRoute waits for this before
  // deciding whether to redirect, so a page refresh doesn't flash a login
  // screen before the stored token has even been checked.
  const [isReady, setIsReady] = useState(false);
  const [authError, setAuthError] = useState(null);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }, []);

  // On mount (and whenever the token changes), validate it and load the
  // user. An expired token is caught client-side first to avoid a wasted
  // round trip; anything the server rejects (expired despite passing the
  // client check due to clock skew, invalid, tampered) also logs out.
  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      if (!token) {
        setIsReady(true);
        return;
      }
      if (isTokenExpired(token)) {
        logout();
        setIsReady(true);
        return;
      }
      try {
        const data = await apiFetch('/api/auth/me', { token });
        if (!cancelled) {
          setUser(data.user);
          setIsReady(true);
        }
      } catch {
        if (!cancelled) {
          logout();
          setIsReady(true);
        }
      }
    }

    loadSession();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const register = useCallback(async (username, email, password) => {
    setAuthError(null);
    try {
      const data = await apiFetch('/api/auth/register', { method: 'POST', body: { username, email, password } });
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
      setUser(data.user);
      return true;
    } catch (err) {
      setAuthError(err.message);
      return false;
    }
  }, []);

  const login = useCallback(async (email, password) => {
    setAuthError(null);
    try {
      const data = await apiFetch('/api/auth/login', { method: 'POST', body: { email, password } });
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
      setUser(data.user);
      return true;
    } catch (err) {
      setAuthError(err.message);
      return false;
    }
  }, []);

  const updatePreferences = useCallback(
    async (prefs) => {
      if (!token) return;
      try {
        const data = await apiFetch('/api/auth/preferences', { method: 'PATCH', body: prefs, token });
        setUser(data.user);
      } catch {
        // Best-effort - preference sync failing shouldn't interrupt editing.
      }
    },
    [token]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: !!user,
        isReady,
        authError,
        register,
        login,
        logout,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
