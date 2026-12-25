import { useTranslation } from 'react-i18next';

import type { LanguageCode } from '@/i18n';

/** Convenience hook for translation functions. */
export function useT() {
  const { t } = useTranslation();
  return t;
}

/** Current language + switcher, persisted to AsyncStorage. */
export function useLanguage() {
  const { i18n } = useTranslation();
  const current: LanguageCode = (i18n.language as LanguageCode) || 'en';
  return current;
}
