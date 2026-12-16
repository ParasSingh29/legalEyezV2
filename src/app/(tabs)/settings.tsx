import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Card, SegmentedButtons, Text } from 'react-native-paper';

import { DisclaimerBanner } from '@/components/disclaimer-banner';
import { useSettings, type Language } from '@/context/settings';
import { Radius, Spacing, useColors } from '@/theme';

/**
 * Settings: language, local-only mode, privacy info and disclaimers.
 * There is intentionally no history section — this app keeps none.
 */
export default function SettingsScreen() {
  const { t, language, setLanguage, localOnly, setLocalOnly, serverConsent, setServerConsent } = useSettings();
  const colors = useColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.pageTitle, { color: colors.text }]}>{t.settingsTitle}</Text>

        {/* Language */}
        <Card style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Card.Content>
            <Text style={[styles.sectionLabel, { color: colors.text }]}>{t.settingsLanguage}</Text>
            <Text style={[styles.sectionBody, { color: colors.textSecondary }]}>{t.settingsLanguageBody}</Text>
            <SegmentedButtons
              value={language}
              onValueChange={(v) => setLanguage(v as Language)}
              buttons={[
                { value: 'en', label: 'English' },
                { value: 'hi', label: 'हिन्दी' },
              ]}
              style={styles.segmented}
            />
          </Card.Content>
        </Card>

        {/* Local-only mode */}
        <Card style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Card.Content>
            <View style={styles.toggleRow}>
              <View style={styles.toggleText}>
                <Text style={[styles.sectionLabel, { color: colors.text }]}>{t.settingsLocalOnly}</Text>
                <Text style={[styles.sectionBody, { color: colors.textSecondary }]}>{t.settingsLocalOnlyBody}</Text>
              </View>
              <Switch
                value={localOnly}
                onValueChange={setLocalOnly}
                trackColor={{ false: colors.outline, true: `${colors.primary}66` }}
                accessibilityLabel={t.settingsLocalOnly}
              />
            </View>
          </Card.Content>
        </Card>

        {/* Privacy & data — including the no-retention note and consent state */}
        <Card style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Card.Content>
            <Text style={[styles.sectionLabel, { color: colors.text }]}>{t.settingsPrivacy}</Text>
            <Text style={[styles.sectionBody, { color: colors.textSecondary }]}>{t.settingsPrivacyBody}</Text>
            <View style={styles.privacyRows}>
              <View style={styles.privacyRow}>
                <Text style={{ color: colors.text, fontSize: 14, flex: 1 }}>{t.onbConsent}</Text>
                <Switch
                  value={serverConsent}
                  onValueChange={setServerConsent}
                  trackColor={{ false: colors.outline, true: `${colors.primary}66` }}
                  accessibilityLabel={t.onbConsent}
                />
              </View>
              <DisclaimerBanner icon="shield-check" text={t.nothingSaved} />
            </View>
          </Card.Content>
        </Card>

        {/* Disclaimers */}
        <Card style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Card.Content>
            <Text style={[styles.sectionLabel, { color: colors.text }]}>{t.settingsDisclaimer}</Text>
            <Text style={[styles.sectionBody, { color: colors.textSecondary }]}>{t.settingsDisclaimerBody}</Text>
          </Card.Content>
        </Card>

        <Text style={[styles.version, { color: colors.textSecondary }]}>{t.settingsVersion}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.six },
  pageTitle: { fontSize: 28, fontWeight: '700', lineHeight: 34 },
  card: { borderRadius: Radius.lg, elevation: 0 },
  sectionLabel: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  sectionBody: { fontSize: 13, lineHeight: 20 },
  segmented: { marginTop: Spacing.three },
  toggleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  toggleText: { flex: 1, gap: 4 },
  privacyRows: { marginTop: Spacing.three, gap: Spacing.three },
  privacyRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  version: { textAlign: 'center', fontSize: 12, marginTop: Spacing.two },
});
