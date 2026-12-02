import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { Geist_700Bold } from '@expo-google-fonts/geist/700Bold';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular';
import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono/500Medium';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { migrate } from '../db/migrations';
import { quietFor } from '../notifications/quickLog';
import { colors, fonts } from '../theme';

// Module scope, per the docs: later can be too late. The root view goes dark so nothing flashes white between screens.
SplashScreen.preventAutoHideAsync();
SystemUI.setBackgroundColorAsync(colors.bg);
// Show the 9 PM reminder even while Kepler is open. On Android, no sound also means no pop-down alert.
// The quick log notification gets re-posted on every open, so it stays silent and only goes in the bar.
Notifications.setNotificationHandler({
  handleNotification: async (n) => quietFor(n.request.identifier)
    ? { shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }
    : { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false },
});

// Every navigator header, tab bar and screen background in the app takes these colours.
const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: colors.text, background: colors.bg, card: colors.surface, text: colors.text, border: colors.line, notification: colors.danger },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, GeistMono_400Regular, GeistMono_500Medium });
  useEffect(() => {
    if (loaded || error) SplashScreen.hide(); // a font that fails to load falls back to the system font
  }, [loaded, error]);
  if (!loaded && !error) return null;

  return (
    // Opens the one Kepler database and brings it up to date before any screen renders.
    <SQLiteProvider databaseName="kepler.db" onInit={migrate}>
      <ThemeProvider value={theme}>
        <Stack screenOptions={{ headerTitleStyle: { fontFamily: fonts.semibold }, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="entry" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
          <Stack.Screen name="accounts/index" options={{ headerShown: false }} />
          <Stack.Screen name="accounts/edit" options={{ headerShown: false }} />
          <Stack.Screen name="categories/index" options={{ headerShown: false }} />
          <Stack.Screen name="categories/edit" options={{ headerShown: false }} />
          <Stack.Screen name="backup" options={{ headerShown: false }} />
          <Stack.Screen name="daily" options={{ headerShown: false }} />
          <Stack.Screen name="reminder" options={{ headerShown: false }} />
        </Stack>
      </ThemeProvider>
      <StatusBar style="light" />
    </SQLiteProvider>
  );
}
