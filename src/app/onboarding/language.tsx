import { Link, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';

import { useSettings } from '@/context/settings';
import { Radius, Spacing, useColors } from '@/theme';

/** Step 1 of 3: choose language. Tapping a language applies it and advances. */
export default function OnboardingLanguage() {
  const { t, setLanguage } = useSettings();
  const colors = useColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>
          {t.onbWelcome}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {t.onbChooseLanguage}
        </Text>

        <Card style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Card.Content>
            <View style={styles.options}>
              <Link href="/onboarding/privacy" asChild>
                <Pressable
                  style={({ pressed }) => [
                    styles.option,
                    { borderColor: colors.outline, opacity: pressed ? 0.7 : 1 },
                  ]}
                  onPress={() => setLanguage('en')}
                  accessibilityRole="button"
                  accessibilityLabel="English">
                  <Text style={[styles.optionTitle, { color: colors.text }]}>English</Text>
                </Pressable>
              </Link>
              <Pressable
                style={({ pressed }) => [
                  styles.option,
                  { borderColor: colors.outline, opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() => {
                  setLanguage('hi');
                  router.push('/onboarding/privacy');
                }}
                accessibilityRole="button"
                accessibilityLabel="हिन्दी">
                <Text style={[styles.optionTitle, { color: colors.text }]}>हिन्दी · Hindi</Text>
              </Pressable>
            </View>
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.four, gap: Spacing.two, paddingBottom: Spacing.six },
  title: { fontSize: 26, fontWeight: '700', lineHeight: 34 },
  subtitle: { fontSize: 15, color: '#5A5F6E', marginTop: -4 },
  card: { borderRadius: Radius.lg },
  options: { flexDirection: 'row', gap: Spacing.three },
  option: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitle: { fontSize: 18, fontWeight: '700' },
});
