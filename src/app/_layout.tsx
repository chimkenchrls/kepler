import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { Geist_700Bold } from '@expo-google-fonts/geist/700Bold';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular';
import { GeistMono_500Medium } from '@expo-google-fonts/geist-mono/500Medium';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState } from 'react';

import { Intro } from '../components/Intro';
import { LockGate } from '../components/LockGate';
import { migrate } from '../db/migrations';
import { quietFor } from '../notifications/quickLog';
import { PrefsProvider, useTheme } from '../prefs';
import { fonts, THEMES } from '../theme';

// Module scope, per the docs: later can be too late. The root view starts dark, like the splash, so nothing flashes white;
// ThemedStack switches it once the look is known.
SplashScreen.preventAutoHideAsync();
SystemUI.setBackgroundColorAsync(THEMES.dark.colors.bg);
// Show the 9 PM reminder even while Kepler is open. On Android, no sound also means no pop-down alert.
// The quick log notification gets re-posted on every open, so it stays silent and only goes in the bar.
Notifications.setNotificationHandler({
  handleNotification: async (n) => quietFor(n.request.identifier)
    ? { shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }
    : { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false },
});

export default function RootLayout() {
  const [loaded, error] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, GeistMono_400Regular, GeistMono_500Medium });
  if (!loaded && !error) return null; // a font that fails to load falls back to the system font

  return (
    // Opens the one Kepler database and brings it up to date before any screen renders.
    // PrefsProvider then reads the look and hides the splash.
    <SQLiteProvider databaseName="kepler.db" onInit={migrate}>
      <PrefsProvider>
        <ThemedStack />
      </PrefsProvider>
    </SQLiteProvider>
  );
}

function ThemedStack() {
  const { scheme, colors } = useTheme();
  const [intro, setIntro] = useState(true); // every cold start
  const endIntro = useCallback(() => setIntro(false), []);
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg);
  }, [colors.bg]);

  // Every navigator header, tab bar and screen background in the app takes these colours.
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: colors.text, background: colors.bg, card: colors.surface, text: colors.text, border: colors.line, notification: colors.danger },
  };

  return (
    <>
      <ThemeProvider value={navTheme}>
        <LockGate hold={intro}>
          <Stack screenOptions={{ headerTitleStyle: { fontFamily: fonts.semibold }, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="entry" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
            <Stack.Screen name="settings" options={{ headerShown: false, animation: 'ios_from_right' }} />
            <Stack.Screen name="spending" options={{ headerShown: false }} />
            <Stack.Screen name="orbi" options={{ headerShown: false }} />
            <Stack.Screen name="streak" options={{ headerShown: false }} />
            <Stack.Screen name="setup" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
            <Stack.Screen name="accounts/edit" options={{ headerShown: false }} />
            <Stack.Screen name="goals/edit" options={{ headerShown: false }} />
            <Stack.Screen name="categories/edit" options={{ headerShown: false }} />
          </Stack>
        </LockGate>
        {/* shortcut: on iOS the setup's fullScreenModal would show over this; Android draws it underneath. Fine while Kepler is Android-only. */}
        {intro && <Intro onDone={endIntro} />}
      </ThemeProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
    </>
  );
}
