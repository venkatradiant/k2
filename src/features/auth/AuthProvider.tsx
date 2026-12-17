import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '@/services/api/endpoints';
import { onUnauthorized } from '@/services/api/client';
import { getSessionToken, setSessionToken } from '@/services/api/session';
import type { User } from '@/types/domain';
import { AuthContext, type AuthStatus } from './authContext';

/**
 * Holds the session. The credential check happens behind the API (the mock
 * server today, a real identity provider later); the UI never sees a password
 * hash. Any 401 from the API ends the session.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() => (getSessionToken() ? 'checking' : 'signed-out'));

  useEffect(() => {
    if (status !== 'checking') return;
    const controller = new AbortController();
    authApi
      .session({ signal: controller.signal })
      .then((u) => {
        setUser(u);
        setStatus('signed-in');
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setSessionToken(null);
        setStatus('signed-out');
      });
    return () => {
      controller.abort();
    };
  }, [status]);

  const endSession = useCallback(() => {
    setSessionToken(null);
    setUser(null);
    setStatus('signed-out');
    qc.clear();
  }, [qc]);

  useEffect(() => onUnauthorized(endSession), [endSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await authApi.login({ email, password });
    setSessionToken(session.token);
    setUser(session.user);
    setStatus('signed-in');
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      endSession();
    }
  }, [endSession]);

  const value = useMemo(() => ({ status, user, signIn, signOut }), [status, user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
