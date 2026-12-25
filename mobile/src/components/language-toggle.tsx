import { Pressable, Text, View } from 'react-native';

import { useTranslation } from 'react-i18next';

import { SUPPORTED_LANGUAGES } from '@/i18n';

/**
 * EN/HI pill toggle. Active pill: teal #0E7490 with white text.
 * Inactive pill: muted canvas #F8FAFC with secondary #475569 text.
 */
export function LanguageToggle() {
  const { i18n } = useTranslation();
  const current = i18n.language?.startsWith('hi') ? 'hi' : 'en';

  return (
    <View style={styles.container}>
      {SUPPORTED_LANGUAGES.map((lang) => {
        const active = lang.code === current;
        return (
          <Pressable
            key={lang.code}
            onPress={() => i18n.changeLanguage(lang.code)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.press, active ? styles.pillActive : styles.pillInactive]}
          >
            <Text style={[styles.text, active ? styles.textActive : styles.textInactive]}>
              {lang.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = {
  container: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 12,
    padding: 4,
  },
  press: {
    minHeight: 36,
    minWidth: 44,
    borderRadius: 8,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 12,
  },
  pillActive: {
    backgroundColor: '#0E7490',
  },
  pillInactive: {
    backgroundColor: '#F8FAFC',
  },
  text: {
    fontSize: 11,
    fontWeight: '600' as const,
  },
  textActive: {
    color: '#FFFFFF',
  },
  textInactive: {
    color: '#475569',
  },
};
