import { Text, View } from 'react-native';

import { useT } from '@/hooks/use-i18n-text';
import { LanguageToggle } from './language-toggle';

/**
 * Brand + language pill header used on auth and home/profile screens.
 * EN/HI switch is a required control on auth pages (docs/page-controls.md).
 */
export function AppHeader({ withToggle }: { withToggle?: boolean }) {
  const t = useT();
  return (
    <View className="flex-row items-center justify-between">
      <View className="items-center gap-1">
        <Text className="text-2xl font-bold text-navy">{t('brand.name')}</Text>
        <Text className="text-xs text-inkSoft">{t('brand.tagline')}</Text>
      </View>
      {withToggle && <LanguageToggle />}
    </View>
  );
}
