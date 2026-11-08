import type { AuthResponse, AuthUser } from '@poozari/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setApiToken } from './api';
import { unregisterPush } from './push';
import { storage as SecureStore } from './storage';

const TOKEN_KEY = 'poozari_token';
const USER_KEY = 'poozari_user';

interface AuthState {
  user: AuthUser | null;
  ready: boolean;
  login: (res: AuthResponse) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [token, rawUser] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(USER_KEY),
        ]);
        if (token && rawUser) {
          setApiToken(token);
          setUser(JSON.parse(rawUser));
          // Drop a session the server no longer accepts (expired or revoked token).
          api.myProfile().catch(async (e: { status?: number }) => {
            if (e?.status === 401) {
              setApiToken(null);
              setUser(null);
              await Promise.all([
                SecureStore.deleteItemAsync(TOKEN_KEY),
                SecureStore.deleteItemAsync(USER_KEY),
              ]);
            }
          });
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const login = useCallback(async (res: AuthResponse) => {
    setApiToken(res.token);
    setUser(res.user);
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, res.token),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(res.user)),
    ]);
  }, []);

  const logout = useCallback(async () => {
    await unregisterPush();
    setApiToken(null);
    setUser(null);
    await Promise.all([
      SecureStore.deleteItemAsync(TOKEN_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
    ]);
  }, []);

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
