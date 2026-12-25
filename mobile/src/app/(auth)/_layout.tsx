import { Stack } from 'expo-router';
import { View } from 'react-native';

import { AppHeader } from '@/components/app-header';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}

/** Shared background + header chrome for auth pages. */
export function AuthChrome({ children }: { children: React.ReactNode }) {
  return (
    <View className="flex-1 bg-canvas px-4 py-6">
      <AppHeader withToggle />
      {children}
    </View>
  );
}
