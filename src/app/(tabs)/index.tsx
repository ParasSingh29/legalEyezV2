import { Link } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Card, Text, Icon } from 'react-native-paper';

import { EmergencyNumbersBar } from '@/components/emergency-numbers-bar';
import { DisclaimerBanner } from '@/components/disclaimer-banner';
import { useSettings } from '@/context/settings';
import { Radius, Spacing, useColors } from '@/theme';

export default function HomeScreen() {
  const { t } = useSettings();
  const colors = useColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Always-visible emergency numbers — one tap from anywhere on Home. */}
        <EmergencyNumbersBar />

        <Text style={[styles.greeting, { color: colors.text }]}>{t.homeGreeting}</Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>{t.homeSub}</Text>

        {/* Exactly two primary actions, one per card. */}
        <Card style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.surface }]}>
          <Card.Content>
            <Link href="/emergency" asChild>
              <View style={[styles.cardInner, { gap: Spacing.two }]}>
                <View style={[styles.iconCircle, { backgroundColor: `${colors.emergency}1A` }]}>
                  <Icon source="alert" size={28} color={colors.emergency} />
                </View>
                <View style={styles.cardText}>
                  <Text style={[styles.cardTitle, { color: colors.emergency }]}>{t.cardEmergencyTitle}</Text>
                  <Text style={[styles.cardBody, { color: colors.textSecondary }]}>{t.cardEmergencyBody}</Text>
                </View>
              </View>
            </Link>
          </Card.Content>
        </Card>

        <Card style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.surface }]}>
          <Card.Content>
            <Link href="/verify" asChild>
              <View style={[styles.cardInner, { gap: Spacing.two }]}>
                <View style={[styles.iconCircle, { backgroundColor: `${colors.primary}1A` }]}>
                  <Icon source="file-search-outline" size={28} color={colors.primary} />
                </View>
                <View style={styles.cardText}>
                  <Text style={[styles.cardTitle, { color: colors.primary }]}>{t.cardVerifyTitle}</Text>
                  <Text style={[styles.cardBody, { color: colors.textSecondary }]}>{t.cardVerifyBody}</Text>
                </View>
              </View>
            </Link>
          </Card.Content>
        </Card>

        <View style={styles.footer}>
          <DisclaimerBanner text={t.nothingSaved} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.four },
  greeting: { fontSize: 28, fontWeight: '700', lineHeight: 34 },
  sub: { fontSize: 15, lineHeight: 22 },
  card: { borderRadius: Radius.lg, elevation: 0 },
  cardInner: { flexDirection: 'row', alignItems: 'center' },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: { flex: 1, gap: 4 },
  cardTitle: { fontSize: 18, fontWeight: '700' },
  cardBody: { fontSize: 14, lineHeight: 20 },
  footer: { marginTop: Spacing.two, gap: Spacing.two },
});
