import { Stack } from 'expo-router';

import { useTheme } from '../../prefs';

// The Settings list sits under any screen opened straight from a link (a deep link, or Home with `withAnchor`), so Back lands on it.
export const unstable_settings = { anchor: 'index' };

/** Settings' screens stack over the tabs, so the bottom bar hides, and glide in from the side, iPhone-style (Android's default rises like a pop-up). Screen draws its own glass header. */
export default function SettingsLayout() {
  const t = useTheme();
  return <Stack screenOptions={{ headerShown: false, animation: 'ios_from_right', contentStyle: { backgroundColor: t.colors.bg } }} />;
}
