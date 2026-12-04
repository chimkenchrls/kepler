import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Chip, Chips } from '../../../components/Chip';
import { Screen } from '../../../components/Screen';
import { Input, Label, Surface } from '../../../components/ui';
import { usePrefs, useStyles, useTheme } from '../../../prefs';
import { type ThemeSetting } from '../../../rules/prefs';
import { type Theme } from '../../../theme';

const LOOKS: { label: string; value: ThemeSetting }[] = [
  { label: 'Dark', value: 'dark' },
  { label: 'Light', value: 'light' },
  { label: 'Match phone', value: 'system' },
];

/** More → Preferences: your name (shown on Home) and the look. */
export default function Preferences() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const prefs = usePrefs();
  const [name, setName] = useState(prefs.name ?? '');

  return (
    <Screen header={{ title: 'Preferences', back: 'MORE' }}>
      <Surface style={styles.section}>
        <Label index={1}>Name</Label>
        <Input
          value={name}
          onChangeText={setName}
          onBlur={() => prefs.setName(name)}
          onSubmitEditing={() => prefs.setName(name)}
          placeholder="What should we call you?"
          maxLength={30}
          accessibilityLabel="Your name"
        />
        <Text style={t.type.bodySmall}>Home says hi with it.</Text>
      </Surface>
      <Surface style={styles.section}>
        <Label index={2}>Look</Label>
        <Chips>
          {LOOKS.map((l) => (
            <Chip key={l.value} label={l.label} selected={prefs.themeSetting === l.value} onPress={() => prefs.setThemeSetting(l.value)} />
          ))}
        </Chips>
        <Text style={t.type.bodySmall}>Match phone follows your phone&apos;s light or dark setting.</Text>
      </Surface>
      <Surface style={styles.section}>
        <Label index={4}>Hide balances</Label>
        <Chips>
          <Chip label="On" selected={prefs.hideBalances} onPress={() => prefs.setHideBalances(true)} />
          <Chip label="Off" selected={!prefs.hideBalances} onPress={() => prefs.setHideBalances(false)} />
        </Chips>
        <Text style={t.type.bodySmall}>Shows ₱•••• instead of amounts.</Text>
      </Surface>
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  section: { gap: 12 },
});
