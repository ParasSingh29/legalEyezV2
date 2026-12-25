import { Text, View } from 'react-native';

import { useT } from '@/hooks/use-i18n-text';

/**
 * Milestone 1 map placeholder. M5 swaps the inside of <MapStubBody> for
 * react-native-maps (GOOGLE_MAPS_API_KEY from .env, graceful when absent).
 */
export function MapStubBody() {
  const t = useT();
  return (
    <View className="flex-row items-center gap-3 rounded-lg border border-dashed border-border bg-canvas p-4">
      <View className="h-10 w-10 items-center justify-center rounded-full bg-teal/10">
        <Text className="text-lg">🗺️</Text>
      </View>
      <View className="flex-1">
        <Text className="text-sm font-semibold text-ink">{t('service1.mapUnavailable')}</Text>
        <Text className="mt-1 text-xs text-inkSoft">{t('service1.mapStub')}</Text>
      </View>
    </View>
  );
}
