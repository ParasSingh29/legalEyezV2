import { Platform, Text, View } from 'react-native';
import { LanguageToggle } from './language-toggle';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

/**
 * Top brand chrome: dark-navy rounded square with a white scales-of-justice
 * glyph + the "LegalEYEZ" serif wordmark. `withToggle` adds the EN/HI pill
 * (used on Home + Profile; auth screens render their own header).
 */
export function PageHeader({ withToggle }: { withToggle?: boolean }) {
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-xl bg-navy shadow-card">
          <MaterialCommunityIcons name="scale-balance" size={22} color="#FFFFFF" />
        </View>
        <Text
          className="text-2xl font-semibold text-navy"
          style={
            Platform.OS === 'web'
              ? { fontFamily: 'Georgia, ui-serif, serif' }
              : undefined
          }
        >
          LegalEYEZ
        </Text>
      </View>
      {withToggle ? <LanguageToggle /> : null}
    </View>
  );
}
