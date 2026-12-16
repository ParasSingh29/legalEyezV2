import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, useColorScheme, View } from 'react-native';
import { PaperProvider } from 'react-native-paper';

import { SettingsProvider, useSettings } from '@/context/settings';
import { themeFor, type Scheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

function Paper({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const theme = themeFor((scheme === 'dark' ? 'dark' : 'light') as Scheme);
  return <PaperProvider theme={theme}>{children}</PaperProvider>;
}

function RootStack() {
  const { hydrated } = useSettings();

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);

  if (!hydrated) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(stack)" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SettingsProvider>
      <Paper>
        <RootStack />
      </Paper>
    </SettingsProvider>
  );
}
