import '../global.css';

import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { I18nextProvider } from 'react-i18next';

import i18n from '@/i18n';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ConsentProvider } from '@/lib/consent';
import { ConsentGateModal } from '@/components/consent-gate-modal';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { ready } = useAuth();

  if (!ready) {
    return null;
  }
  SplashScreen.hideAsync();

  return (
    <>
      <ConsentGateModal />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="+not-found" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ConsentProvider>
        <I18nextProvider i18n={i18n}>
          <StatusBar style="dark" />
          <RootNavigator />
        </I18nextProvider>
      </ConsentProvider>
    </AuthProvider>
  );
}
