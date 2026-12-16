import { Link, router } from 'expo-router';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';

import { useSettings } from '@/context/settings';
import { Radius, Spacing, useColors } from '@/theme';

/** Step 2 of 3: privacy explainer + the single opt-in consent toggle (off by default). */
export default function OnboardingPrivacy() {
  const { t, serverConsent, setServerConsent } = useSettings();
  const colors = useColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>{t.onbPrivacy}</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{t.onbPrivacyBody}</Text>

        <Card style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Card.Content>
            <View style={styles.toggleRow}>
              <View style={styles.toggleText}>
                <Text style={[styles.toggleTitle, { color: colors.text }]}>{t.onbConsent}</Text>
                <Text style={[styles.toggleBody, { color: colors.textSecondary }]}>{t.onbConsentBody}</Text>
              </View>
              <Switch
                value={serverConsent}
                onValueChange={setServerConsent}
                trackColor={{ false: colors.outline, true: `${colors.primary}66` }}
                thumbColor={serverConsent ? colors.primary : undefined}
                accessibilityLabel={t.onbConsent}
              />
            </View>
          </Card.Content>
        </Card>

        <View style={styles.actions}>
          <Button mode="outlined" style={{ flex: 1 }} labelStyle={{ textAlign: 'center' }} onPress={() => router.back()}>
            {t.onbBack}
          </Button>
          <Button mode="contained" style={{ flex: 2 }} onPress={() => router.push('/onboarding/disclaimer')}>
            {t.onbNext}
          </Button>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.six },
  title: { fontSize: 26, fontWeight: '700', lineHeight: 34 },
  body: { fontSize: 15, lineHeight: 24 },
  card: { borderRadius: Radius.lg },
  toggleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  toggleText: { flex: 1, gap: 6 },
  toggleTitle: { fontSize: 16, fontWeight: '600' },
  toggleBody: { fontSize: 13, lineHeight: 20 },
  actions: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
});
