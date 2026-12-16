import { StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { useColors, Radius } from '@/theme';

/**
 * Inline disclaimer. These are shown on every results/planning screen,
 * never hidden in a menu.
 */
export function DisclaimerBanner({
  icon = 'information-variant',
  text,
  tone = 'neutral',
}: {
  icon?: string;
  text: string;
  tone?: 'neutral' | 'danger';
}) {
  const colors = useColors();
  const fg = tone === 'danger' ? colors.danger : colors.textSecondary;

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surfaceVariant, borderColor: colors.outline }]}>
      <Icon size={20} color={fg} source={icon as never} />
      <Text style={[styles.text, { color: fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
  },
  text: { flex: 1, fontSize: 13, lineHeight: 18 },
});
