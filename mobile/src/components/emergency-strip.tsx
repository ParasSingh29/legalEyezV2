import * as Linking from 'expo-linking';
import { Pressable, Text, View } from 'react-native';

import { EMERGENCY_NUMBERS } from '@/lib/api';
import { useT } from '@/hooks/use-i18n-text';

const LABELS = {
  police: 'home.police',
  women: 'home.womenHelpline',
  child: 'home.childLine',
} as const;

/** Pinned emergency banner — 112 / 1930 / 15100, tap-to-call. */
export function EmergencyStrip() {
  const t = useT();

  async function call(number: string) {
    try {
      await Linking.openURL(`tel:${number}`);
    } catch {
      // tel: not supported (web demo) — no-op
    }
  }

  return (
    <View className="mb-4 rounded-card bg-emergency p-4">
      <Text className="text-sm font-bold text-white">
        {t('home.emergencyBanner')}
      </Text>
      <View className="mt-3 flex-row gap-3">
        {EMERGENCY_NUMBERS.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => call(item.number)}
            className="min-h-[48px] flex-1 items-center justify-center rounded-lg bg-white/15"
            accessibilityRole="button"
            accessibilityLabel={`${t(LABELS[item.key])} ${item.number}`}
          >
            <Text className="text-lg font-bold text-white">{item.number}</Text>
            <Text className="text-[10px] text-white/80">{t(LABELS[item.key])}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
