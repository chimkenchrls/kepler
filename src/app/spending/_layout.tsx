import { Stack } from 'expo-router';

import { useTheme } from '../../prefs';

/** Where it went and its drill-down stack over the tabs, so the bottom bar hides. Screen draws its own header. */
export default function SpendingLayout() {
  const t = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.bg } }} />;
}
