import { Pressable, Text, View } from 'react-native';

/** Inline error banner for form/API failures. */
export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  if (!message) return null;
  return (
    <View className="mb-3 flex-row items-center justify-between rounded-card bg-unsafe/10 p-3">
      <Text className="flex-1 pr-2 text-sm font-medium text-unsafe">{message}</Text>
      {onDismiss ? (
        <Pressable onPress={onDismiss} className="min-h-[32px] min-w-[32px] items-center justify-center">
          <Text className="text-sm font-bold text-unsafe">×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
