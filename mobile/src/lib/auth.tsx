import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { ApiError, api, AuthResponse, PublicUser } from './api';

const TOKEN_KEY = 'legaleyez.auth.token';
const USER_KEY = 'legaleyez.auth.user';

interface AuthState {
  /** True once the persisted session has been restored (or absence confirmed). */
  ready: boolean;
  token: string | null;
  user: PublicUser | null;
  signedIn: boolean;
  /** Runs api.login, persists the session, and updates state. */
  signIn: (input: { email?: string; phone?: string; password: string }) => Promise<PublicUser>;
  /** Runs api.register, persists the session, and updates state. */
  signUp: (input: {
    email?: string;
    phone?: string;
    password: string;
    dpdp_consent: boolean;
  }) => Promise<PublicUser>;
  signOut: () => Promise<void>;
  /** Persist updated user record (e.g. after /api/me/preferences). */
  setUser: (user: PublicUser) => void;
  /** PUT /api/me/preferences and update local session. */
  updatePreferences: (input: {
    preferred_language?: string;
    local_only?: boolean;
    ai_sharing_opt_in?: boolean;
  }) => Promise<PublicUser>;
  /** Surface backend errors in a displayable message. */
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

async function persistSession(result: AuthResponse): Promise<void> {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, result.access_token],
    [USER_KEY, JSON.stringify(result.user)],
  ]);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUserState] = useState<PublicUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);
        if (storedToken && storedUser) {
          setToken(storedToken);
          setUserState(JSON.parse(storedUser) as PublicUser);
        }
      } catch {
        // corrupted persistence — start signed out
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const applySession = useCallback(async (result: AuthResponse) => {
    await persistSession(result);
    setToken(result.access_token);
    setUserState(result.user);
    return result.user;
  }, []);

  const signIn = useCallback(
    async (input: { email?: string; phone?: string; password: string }) => {
      const result = await api.login(input);
      await applySession(result);
      return result.user;
    },
    [applySession],
  );

  const signUp = useCallback(
    async (input: {
      email?: string;
      phone?: string;
      password: string;
      dpdp_consent: boolean;
    }) => {
      const result = await api.register(input);
      await applySession(result);
      return result.user;
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    setToken(null);
    setUserState(null);
    setError(null);
  }, []);

  const setUser = useCallback((next: PublicUser) => {
    setUserState(next);
    AsyncStorage.setItem(USER_KEY, JSON.stringify(next));
  }, []);

  const updatePreferences = useCallback(
    async (input: {
      preferred_language?: string;
      local_only?: boolean;
      ai_sharing_opt_in?: boolean;
    }) => {
      if (!token) throw new ApiError(401, 'Not signed in');
      const next = await api.setPreferences(token, input);
      setUser(next);
      return next;
    },
    [token, setUser],
  );

  const value = useMemo<AuthState>(
    () => ({
      ready,
      token,
      user,
      signedIn: Boolean(token && user),
      signIn,
      signUp,
      signOut,
      setUser,
      updatePreferences,
      error,
      clearError: () => setError(null),
    }),
    [ready, token, user, signIn, signUp, signOut, setUser, updatePreferences, error],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}

/** Format an ApiError / unknown error into a user-facing message. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.detail;
  if (err instanceof Error) return err.message;
  return String(err);
}
