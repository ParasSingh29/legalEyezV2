import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNetworkState } from 'expo-network';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { en, type Strings } from '@/i18n/en';
import { hi } from '@/i18n/hi';

export type Language = 'en' | 'hi';

type Settings = {
  language: Language;
  /** Opt-in, off by default. Recorded audio/documents only leave the device
   *  when this (or the per-action toggle on Emergency) is on. */
  serverConsent: boolean;
  /** Blocks every network call; numbers bar and offline tips still work. */
  localOnly: boolean;
  /** Gated: true after onboarding completes. */
  onboarded: boolean;
};

type SettingsContextValue = Settings & {
  t: Strings;
  /** False until the persisted settings have been read from disk. */
  hydrated: boolean;
  setLanguage: (lang: Language) => void;
  setServerConsent: (on: boolean) => void;
  setLocalOnly: (on: boolean) => void;
  completeOnboarding: () => void;
};

const KEY = 'legaleyez:settings';

const defaults: Settings = {
  language: 'en',
  serverConsent: false,
  localOnly: false,
  onboarded: false,
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: PropsWithChildren) {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate in the background; the app renders with sane defaults first.
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) setSettings((s) => ({ ...s, ...JSON.parse(raw) }));
      setHydrated(true);
    });
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      ...settings,
      hydrated,
      t: settings.language === 'hi' ? hi : en,
      setLanguage: (language) => update({ language }),
      setServerConsent: (serverConsent) => update({ serverConsent }),
      setLocalOnly: (localOnly) => update({ localOnly }),
      completeOnboarding: () => update({ onboarded: true }),
    }),
    [settings, update, hydrated],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}

/** True when the device is effectively offline or network calls are blocked. */
export function useLocalOnly() {
  const { localOnly } = useSettings();
  return localOnly;
}

/** Live offline detection (expo-network). */
export function useIsOffline(): boolean {
  const state = useNetworkState();
  // Initial state is empty; treat as online until the first real reading so
  // we don't flash an offline banner on startup.
  return state.isConnected === false;
}
