import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EntryItem } from '../../components/EntryItem';
import { MonthSwitcher } from '../../components/MonthSwitcher';
import { Screen } from '../../components/Screen';
import { Surface } from '../../components/ui';
import { type EntryRow, listEntries } from '../../db/entries';
import { dayStamp, monthLabel, monthName, monthOf, monthRange, today } from '../../rules/dates';
import { colors, type } from '../../theme';

export default function EntriesScreen() {
  const db = useSQLiteContext();
  const [month, setMonth] = useState(() => monthOf(today()));
  const [todayDate, setTodayDate] = useState(today);
  const [entries, setEntries] = useState<EntryRow[]>([]);

  // Reload on coming back into view (e.g. after logging an Entry) and on a month change.
  useFocusEffect(
    useCallback(() => {
      setTodayDate(today());
      listEntries(db, monthRange(month)).then(setEntries);
    }, [db, month]),
  );

  // Rows arrive newest day first, so a new section starts whenever the date changes.
  const sections: { date: string; data: EntryRow[] }[] = [];
  for (const e of entries) {
    if (sections.at(-1)?.date !== e.date) sections.push({ date: e.date, data: [] });
    sections.at(-1)!.data.push(e);
  }

  return (
    <Screen header={{ crumb: 'KEPLER / ENTRIES', title: monthName(month), right: <MonthSwitcher month={month} currentMonth={monthOf(todayDate)} onChange={setMonth} /> }}>
      {sections.length === 0 && (
        <Surface>
          <Text style={type.bodySmall}>No Entries in {monthLabel(month)}.</Text>
        </Surface>
      )}
      {sections.map((s) => {
        const [day, date] = dayStamp(s.date, todayDate).split(' ');
        return (
          <View key={s.date} style={styles.day}>
            <View style={styles.dayHead} accessibilityRole="header" accessible accessibilityLabel={`${day} ${date}`}>
              <Text style={[type.label, styles.dayName]}>{day}</Text>
              <Text style={type.label}>{date}</Text>
              <View style={styles.rule} />
              <View style={styles.cross}>
                <View style={styles.crossH} />
                <View style={styles.crossV} />
              </View>
            </View>
            <Surface style={styles.card}>
              {s.data.map((e, i) => <EntryItem key={e.id} entry={e} divider={i > 0} />)}
            </Surface>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  day: { gap: 8 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6, paddingHorizontal: 4 },
  dayName: { color: colors.text },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  card: { paddingVertical: 0, paddingHorizontal: 14 },
  cross: { width: 9, height: 9 },
  crossH: { position: 'absolute', top: 4, left: 0, width: 9, height: 1, backgroundColor: colors.decor },
  crossV: { position: 'absolute', left: 4, top: 0, width: 1, height: 9, backgroundColor: colors.decor },
});
