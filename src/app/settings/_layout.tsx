import { Stack } from 'expo-router';

import { useTheme } from '../../prefs';

// The Settings list sits under any screen opened straight from a link (a deep link, or Home with `withAnchor`), so Back lands on it.
export const unstable_settings = { anchor: 'index' };

/** Settings' screens stack over the tabs, so the bottom bar hides. Screen draws its own glass header. */
export default function SettingsLayout() {
  const t = useTheme();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.bg } }} />;
}
