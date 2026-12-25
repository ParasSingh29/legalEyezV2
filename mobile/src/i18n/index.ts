import { initReactI18next } from 'react-i18next';
import i18next from 'i18next';

import { en } from './en';
import { hi } from './hi';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'EN' },
  { code: 'hi', label: 'HI' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

// `i18next.use()` is the documented default-instance plugin loader (not the
// bare named `use` export) — silences the no-named-as-default-member false positive.
// eslint-disable-next-line import/no-named-as-default-member
i18next.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
  },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  compatibilityJSON: 'v4',
});

export default i18next;
