import { Linking, StyleSheet, View } from 'react-native';
import { useTheme as usePaperTheme, Button, Text } from 'react-native-paper';

import { useSettings } from '@/context/settings';
import { useColors, Radius } from '@/theme';

type Number = { label: string; number: string };

const NUMBERS: Omit<Number, 'label'>[] = [
  { number: '112' },
  { number: '1930' },
  { number: '15100' },
];

/**
 * Always-visible emergency numbers. Tapping a card dials the number — this
 * is the app's offline state: it needs no network at all.
 */
export function EmergencyNumbersBar() {
  const theme = usePaperTheme();
  const { t } = useSettings();
  const colors = useColors();

  const labels = [t.numEmergency, t.numWomen, t.numNalsa];

  const dial = (number: string) => {
    Linking.openURL(`tel:${number}`).catch(() => {});
  };

  return (
    <View style={[styles.wrap, { backgroundColor: theme.colors.surfaceVariant }]}>
      {NUMBERS.map((n, i) => (
        <Button
          key={n.number}
          mode="text"
          style={styles.item}
          labelStyle={[styles.label, { color: colors.text }]}
          textColor={colors.text}
          onPress={() => dial(n.number)}>
          <Text style={[styles.number, { color: i === 0 ? colors.emergency : colors.primary }]}>
            {n.number}
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>{labels[i]}</Text>
        </Button>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  item: { flex: 1, margin: 0, paddingVertical: 8, gap: 2 },
  label: { alignItems: 'center' },
  number: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  sub: { fontSize: 11, textAlign: 'center' },
});
