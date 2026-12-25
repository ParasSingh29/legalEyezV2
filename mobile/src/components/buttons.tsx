import { ActivityIndicator, Pressable, Text } from 'react-native';

/** 52px full-width primary CTA — solid navy with crisp white text. */
export function PrimaryButton({
  label,
  loading,
  disabled,
  onPress,
  trailing,
}: {
  label: string;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
  trailing?: string;
}) {
  const blocked = Boolean(loading || disabled);
  return (
    <Pressable
      onPress={onPress}
      disabled={blocked}
      className="h-[52px] flex-row items-center justify-center gap-2 rounded-xl2 bg-navy"
      style={blocked ? { opacity: 0.55, backgroundColor: '#94A3B8' } : undefined}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <>
          <Text className="text-base font-semibold text-white">{label}</Text>
          {trailing ? <Text className="text-base text-white/80">{trailing}</Text> : null}
        </>
      )}
    </Pressable>
  );
}

/** Secondary action — outlined, navy text. `tone` variants for emergency. */
export function SecondaryButton({
  label,
  onPress,
  tone = 'navy',
  icon,
}: {
  label: string;
  onPress: () => void;
  tone?: 'navy' | 'emergency';
  icon?: string;
}) {
  const color = tone === 'emergency' ? '#991B1B' : '#0F2942';
  const border = tone === 'emergency' ? 'border-emergency/40' : 'border-border';
  return (
    <Pressable
      onPress={onPress}
      className={`h-[52px] flex-row items-center justify-center gap-2 rounded-xl2 border bg-card px-4 ${border}`}
      accessibilityRole="button"
    >
      {icon ? <Text>{icon}</Text> : null}
      <Text className="text-sm font-semibold" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}
