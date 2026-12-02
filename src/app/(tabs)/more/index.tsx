import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { type Href, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '../../../components/Screen';
import { Label, Tile } from '../../../components/ui';
import { colors, type } from '../../../theme';

const LINKS: { title: string; hint: string; href: Href }[] = [
  { title: 'Accounts', hint: 'Cash, GCash, Maya and banks', href: '/more/accounts' },
  { title: 'Categories', hint: 'What your money goes to and comes from', href: '/more/categories' },
  { title: "Today's number", hint: 'Allowance or salary, and when it last came', href: '/more/daily' },
  { title: 'Reminders', hint: '9 PM nudge and a tap-to-log notification', href: '/more/reminder' },
  { title: 'Backup & restore', hint: 'Save a copy of your data, or bring one back', href: '/more/backup' },
];

export default function MoreScreen() {
  return (
    <Screen header={{ crumb: 'KEPLER / MORE' }}>
      {LINKS.map((l, i) => (
        <Tile key={l.title} onPress={() => router.push(l.href)} accessibilityLabel={l.title}>
          <View style={styles.row}>
            <View style={styles.text}>
              <Label index={i + 1}>{l.title}</Label>
              <Text style={type.body}>{l.hint}</Text>
            </View>
            <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
          </View>
        </Tile>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, gap: 6 },
});
