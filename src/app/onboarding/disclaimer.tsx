import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Icon, Text } from 'react-native-paper';

import { useSettings } from '@/context/settings';
import { Radius, Spacing, useColors } from '@/theme';

/** Step 3 of 3: the disclaimers. Completing onboarding unlocks the app. */
export default function OnboardingDisclaimer() {
  const { t, completeOnboarding } = useSettings();
  const colors = useColors();

  const start = () => {
    completeOnboarding();
    router.replace('/');
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>{t.onbDisclaimer}</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{t.onbDisclaimerBody}</Text>

        <Card style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Card.Content>
            <View style={styles.rows}>
              <View style={styles.row}>
                <Icon source="lock" size={20} color={colors.success} />
                <Text style={[styles.rowText, { color: colors.text }]}>{t.onbPrivacyBody}</Text>
              </View>
              <View style={styles.row}>
                <Icon source="shield-alert" size={20} color={colors.warning} />
                <Text style={[styles.rowText, { color: colors.text }]}>{t.emergencyDisclaimer}</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        <Button
          mode="contained"
          style={styles.cta}
          buttonColor={colors.primary}
          textColor={colors.onPrimary}
          labelStyle={{ fontSize: 17, fontWeight: '700' }}
          onPress={start}>
          {t.onbGetStarted}
        </Button>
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
  rows: { gap: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  rowText: { flex: 1, fontSize: 14, lineHeight: 20 },
  cta: { marginTop: Spacing.three, height: 56 },
});
