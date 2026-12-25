import { Pressable, Switch, Text, View } from 'react-native';

/** Labelled toggle row used in Profile (Local-Only / AI sharing switches). */
export function SwitchRow({
  label,
  subtitle,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      className="flex-row items-center justify-between gap-3"
      onPress={() => !disabled && onValueChange(!value)}
      disabled={disabled}
    >
      <View className="flex-1">
        <Text className="text-base font-medium text-ink">{label}</Text>
        {subtitle ? <Text className="mt-0.5 text-xs text-inkSoft">{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: '#E2E8F0', true: '#0E7490' }}
        thumbColor="#FFFFFF"
        ios_backgroundColor="#E2E8F0"
        style={{ transform: [{ scale: 0.9 }] }}
      />
    </Pressable>
  );
}
