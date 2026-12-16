import { Redirect, Tabs } from 'expo-router';
import { useSettings } from '@/context/settings';
import { useColors } from '@/theme';

/**
 * Home and Settings on the tab bar. Emergency and Verify live in the
 * (stack) group and push on top of Home — back returns to Home.
 */
export default function TabsLayout() {
  const { t, onboarded, hydrated } = useSettings();
  const colors = useColors();

  // First launch: everything goes through onboarding.
  if (hydrated && !onboarded) {
    return <Redirect href="/onboarding/language" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.outline },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: t.tabHome, tabBarLabel: t.tabHome }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: t.tabSettings, tabBarLabel: t.tabSettings }}
      />
    </Tabs>
  );
}
