import { Redirect } from 'expo-router';

/** Landing route — opens the 4-tab shell directly. */
export default function RootIndex() {
  return <Redirect href="/(tabs)" />;
}
