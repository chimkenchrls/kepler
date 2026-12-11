import { authenticateAsync } from 'expo-local-authentication';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Chip, Chips } from '../../components/Chip';
import { hasScreenLock } from '../../components/LockGate';
import { Screen } from '../../components/Screen';
import { Input, Label, Surface } from '../../components/ui';
import { usePrefs, useStyles, useTheme } from '../../prefs';
import { cleanName, type ThemeSetting } from '../../rules/prefs';
import type { StreakOnHome } from '../../rules/streak';
import { type Theme } from '../../theme';

const LOOKS: { label: string; value: ThemeSetting }[] = [
  { label: 'Dark', value: 'dark' },
  { label: 'Light', value: 'light' },
  { label: 'Match phone', value: 'system' },
];

const STREAKS: { label: string; value: StreakOnHome }[] = [
  { label: 'Card', value: 'card' },
  { label: 'Small number', value: 'number' },
  { label: 'Both', value: 'both' },
];

/** Settings → Preferences: your name (shown on Home), the look, the streak on Home, app lock, hide balances and Orbi. */
export default function Preferences() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const prefs = usePrefs();
  const [name, setName] = useState(prefs.name ?? '');
  const [canLock, setCanLock] = useState<boolean | null>(null);

  // Back doesn't blur the field, so save what's typed when the screen goes away too.
  const typed = useRef(name);
  const latest = useRef(prefs);
  useEffect(() => {
    latest.current = prefs;
  });
  function saveName() {
    if (cleanName(typed.current) !== latest.current.name) latest.current.setName(typed.current);
  }
  useEffect(() => saveName, []);

  useEffect(() => {
    hasScreenLock().then(setCanLock);
  }, []);

  // On only after one successful unlock, so the user proves the lock works before it can lock them out.
  async function lockOn() {
    if (prefs.appLock) return;
    const result = await authenticateAsync({ promptMessage: 'Turn on app lock' }).catch(() => null);
    if (result?.success) await prefs.setAppLock(true);
  }

  return (
    <Screen header={{ title: 'Preferences', back: 'SETTINGS' }}>
      <Surface style={styles.section}>
        <Label>Name</Label>
        <Input
          value={name}
          onChangeText={(text) => {
            typed.current = text;
            setName(text);
          }}
          onBlur={() => {
            saveName();
            setName(cleanName(typed.current) ?? ''); // show it as saved
          }}
          onSubmitEditing={saveName}
          placeholder="What should we call you?"
          maxLength={30}
          autoCapitalize="words"
          accessibilityLabel="Your name"
        />
        <Text style={t.type.bodySmall}>Home says hi with it.</Text>
      </Surface>
      <Surface style={styles.section}>
        <Label>Look</Label>
        <Chips>
          {LOOKS.map((l) => (
            <Chip key={l.value} label={l.label} selected={prefs.themeSetting === l.value} onPress={() => prefs.setThemeSetting(l.value)} />
          ))}
        </Chips>
        <Text style={t.type.bodySmall}>Match phone follows your phone&apos;s light or dark setting.</Text>
      </Surface>
      <Surface style={styles.section}>
        <Label>Streak on Home</Label>
        <Chips>
          {STREAKS.map((s) => (
            <Chip key={s.value} label={s.label} selected={prefs.streakOnHome === s.value} onPress={() => prefs.setStreakOnHome(s.value)} />
          ))}
        </Chips>
        <Text style={t.type.bodySmall}>The small number sits above the greeting. Tap it for the rest.</Text>
      </Surface>
      <Surface style={styles.section}>
        <Label>App lock</Label>
        <Chips>
          <Chip label="On" selected={prefs.appLock} disabled={!canLock} onPress={lockOn} />
          <Chip label="Off" selected={!prefs.appLock} disabled={!canLock} onPress={() => prefs.setAppLock(false)} />
        </Chips>
        <Text style={t.type.bodySmall}>
          {canLock === false ? 'Set a screen lock on your phone first.' : "Uses your phone's fingerprint or screen lock."}
        </Text>
      </Surface>
      <Surface style={styles.section}>
        <Label>Hide balances</Label>
        <Chips>
          <Chip label="On" selected={prefs.hideBalances} onPress={() => prefs.setHideBalances(true)} />
          <Chip label="Off" selected={!prefs.hideBalances} onPress={() => prefs.setHideBalances(false)} />
        </Chips>
        <Text style={t.type.bodySmall}>Shows ₱•••• instead of amounts.</Text>
      </Surface>
      <Surface style={styles.section}>
        <Label>Orbi</Label>
        <Chips>
          <Chip label="On" selected={prefs.orbi} onPress={() => (prefs.orbi ? undefined : router.push('/orbi'))} />
          <Chip label="Off" selected={!prefs.orbi} onPress={() => prefs.setOrbi(false)} />
        </Chips>
        <Text style={t.type.bodySmall}>Your money helper. When it&apos;s off, it sends nothing.</Text>
      </Surface>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  section: { gap: 12 },
});
