import { StyleSheet, View } from 'react-native';
import { Colors, Spacing } from '@/constants/theme';
import { ThemedText } from '@/components/themed-text';

type MeterProps = {
  label: string;
  score: number; // 0-100
  color: string;
  reasons: string[];
};

export default function ResultMeter({ label, score, color, reasons }: MeterProps) {
  return (
    <View style={styles.container}>
      <ThemedText style={styles.label}>{label}</ThemedText>
      <View style={[styles.barContainer, { backgroundColor: color + '40' }]}>
        <View style={[styles.bar, { width: `${score}%`, backgroundColor: color }]} />
      </View>
      <ThemedText style={styles.score}>{score}%</ThemedText>
      <View style={styles.reasons}>
        {reasons.map((r, i) => (
          <ThemedText key={i} style={styles.reasonText}>• {r}</ThemedText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: Spacing.four },
  label: { fontSize: 16, fontWeight: '600', marginBottom: Spacing.one },
  barContainer: { height: 12, borderRadius: 6, overflow: 'hidden' },
  bar: { height: '100%' },
  score: { fontSize: 14, fontWeight: 'bold', marginTop: Spacing.half },
  reasons: { marginTop: Spacing.one },
  reasonText: { fontSize: 12, color: Colors.light.textSecondary },
});
