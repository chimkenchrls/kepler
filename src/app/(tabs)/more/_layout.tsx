import { Stack } from 'expo-router';

import { colors } from '../../../theme';

// The More list sits under any screen opened straight from a link (a deep link, or Home with `withAnchor`), so Back lands on it.
export const unstable_settings = { anchor: 'index' };

/** More's screens stack inside the More tab, so the tab bar stays. Screen draws its own glass header. */
export default function MoreLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
