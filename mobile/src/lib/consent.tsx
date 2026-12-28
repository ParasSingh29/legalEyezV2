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

export const CONSENT_VERSION = '2026-12-v3';
const STORAGE_KEY = 'legaleyez.consent.v3';

export interface ConsentState {
  /** Whether the user acknowledged the first-launch Terms & Privacy notice (Guest Mode allowed even with AI toggles OFF). */
  termsAccepted: boolean;
  /** Granular opt-in toggles — ALL default to false (non-pre-ticked). */
  consentTranscription: boolean;
  consentSummary: boolean;
  consentForensic: boolean;
  /** Opt-in encrypted vault saving (authenticated users only; default false). */
  saveEncryptedCopy: boolean;
  consentVersion: string | null;
  updatedAt: string | null;
}

const DEFAULT_CONSENT: ConsentState = {
  termsAccepted: false,
  consentTranscription: false,
  consentSummary: false,
  consentForensic: false,
  saveEncryptedCopy: false,
  consentVersion: null,
  updatedAt: null,
};

interface ConsentContextValue {
  ready: boolean;
  consent: ConsentState;
  acceptTermsAndChoices: (partial: Partial<Pick<ConsentState, 'consentTranscription' | 'consentSummary' | 'consentForensic'>>) => Promise<void>;
  updateConsent: (partial: Partial<ConsentState>) => Promise<void>;
  revokeAll: () => Promise<void>;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);

export function ConsentProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [consent, setConsent] = useState<ConsentState>(DEFAULT_CONSENT);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<ConsentState>;
          setConsent({
            ...DEFAULT_CONSENT,
            ...parsed,
          });
        }
      } catch {
        // corrupted storage — stay unconsented
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persist = useCallback(async (next: ConsentState) => {
    setConsent(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const acceptTermsAndChoices = useCallback(
    async (partial: Partial<Pick<ConsentState, 'consentTranscription' | 'consentSummary' | 'consentForensic'>>) => {
      const next: ConsentState = {
        ...consent,
        termsAccepted: true,
        consentTranscription: Boolean(partial.consentTranscription),
        consentSummary: Boolean(partial.consentSummary),
        consentForensic: Boolean(partial.consentForensic),
        consentVersion: CONSENT_VERSION,
        updatedAt: new Date().toISOString(),
      };
      await persist(next);
    },
    [consent, persist],
  );

  const updateConsent = useCallback(
    async (partial: Partial<ConsentState>) => {
      const next: ConsentState = {
        ...consent,
        ...partial,
        consentVersion: CONSENT_VERSION,
        updatedAt: new Date().toISOString(),
      };
      await persist(next);
    },
    [consent, persist],
  );

  const revokeAll = useCallback(async () => {
    const next: ConsentState = {
      ...DEFAULT_CONSENT,
      termsAccepted: consent.termsAccepted,
      consentVersion: CONSENT_VERSION,
      updatedAt: new Date().toISOString(),
    };
    await persist(next);
  }, [consent.termsAccepted, persist]);

  const value = useMemo<ConsentContextValue>(
    () => ({ ready, consent, acceptTermsAndChoices, updateConsent, revokeAll }),
    [ready, consent, acceptTermsAndChoices, updateConsent, revokeAll],
  );

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export function useConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) throw new Error('useConsent must be used within <ConsentProvider>');
  return ctx;
}
