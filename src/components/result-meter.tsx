import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { useColors } from '@/theme';
import { useSettings } from '@/context/settings';

type MeterProps = {
  label: string;
  score: number; // 0-100
  /** Semantic key into the calm palette. */
  tone: 'success' | 'danger' | 'warning' | 'primary';
  reasons: string[];
};

/**
 * One meter + expandable "why" list. The reasons are the evidence a stressed
 * user can actually check, so they're a prominent first-class element.
 */
export default function ResultMeter({ label, score, tone, reasons }: MeterProps) {
  const [open, setOpen] = useState(false);
  const colors = useColors();
  const { t } = useSettings();
  const bar = colors[tone];

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.score, { color: bar }]}>{Math.round(score)}%</Text>
      </View>
      <View style={[styles.barContainer, { backgroundColor: `${bar}33`, borderColor: colors.outline }]}>
        <View style={[styles.bar, { width: `${Math.min(100, Math.max(0, score))}%`, backgroundColor: bar }]} />
      </View>

      {reasons.length > 0 && (
        <View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={open ? t.whyCollapse : t.whyExpand}
            style={({ pressed }) => [styles.reasonsHeader, pressed && { opacity: 0.7 }]}
            onPress={() => setOpen((o) => !o)}>
            <Icon size={16} color={colors.textSecondary} source={open ? 'chevron-up' : 'chevron-down'} />
            <Text style={[styles.reasonsLabel, { color: colors.textSecondary }]}>
              {open ? t.whyCollapse : t.whyExpand}
            </Text>
          </Pressable>
          {open && (
            <View style={styles.reasons}>
              {reasons.map((r, i) => (
                <View key={i} style={[styles.reasonRow, { borderLeftColor: bar }]}>
                  <Text style={[styles.reasonText, { color: colors.textSecondary }]}>{r}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 24 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
  },
  label: { fontSize: 16, fontWeight: '600' },
  score: { fontSize: 16, fontWeight: '700' },
  barContainer: {
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
    borderWidth: 1,
  },
  bar: { height: '100%', borderRadius: 7 },
  reasonsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    marginTop: 4,
  },
  reasonsLabel: { fontSize: 13 },
  reasons: { marginTop: 4 },
  reasonRow: {
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
    paddingLeft: 10,
    marginBottom: 6,
  },
  reasonText: { fontSize: 13, lineHeight: 18 },
});
