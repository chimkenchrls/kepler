import { type Href, router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { Label, Tile } from '../../components/ui';
import { type Theme } from '../../theme';
import { useStyles, useTheme } from '../../prefs';

const LINKS: { title: string; hint: string; href: Href }[] = [
  { title: 'Preferences', hint: 'Name, look, app lock, hide balances', href: '/settings/preferences' },
  { title: 'Categories', hint: 'What your money goes to and comes from', href: '/settings/categories' },
  { title: "Today's number", hint: 'Allowance or salary, and when it last came', href: '/settings/daily' },
  { title: 'Reminders', hint: '9 PM nudge and a tap-to-log notification', href: '/settings/reminder' },
  { title: 'Backup & export', hint: 'Save a copy of your data, bring one back, or export to CSV', href: '/settings/backup' },
  { title: 'About', hint: 'Why Kepler, your data, source code', href: '/settings/about' },
];

/** Settings, opened from the gear: over the tabs, so the bottom bar hides. */
export default function SettingsScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <Screen header={{ title: 'Settings', back: 'BACK' }}>
      {LINKS.map((l) => (
        <Tile key={l.title} onPress={() => router.push(l.href)} accessibilityLabel={l.title}>
          <View style={styles.row}>
            <View style={styles.text}>
              <Label>{l.title}</Label>
              <Text style={t.type.body}>{l.hint}</Text>
            </View>
            <ChevronRight size={20} color={t.colors.muted} />
          </View>
        </Tile>
      ))}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, gap: 6 },
});
