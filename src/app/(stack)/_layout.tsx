import { Stack } from 'expo-router';

/**
 * Full-screen flows: Emergency and Verify. The tab bar is hidden for them;
 * back always returns to Home.
 */
export default function StackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
