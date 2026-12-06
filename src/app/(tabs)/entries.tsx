import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { EntryItem } from '../../components/EntryItem';
import { MonthSwitcher } from '../../components/MonthSwitcher';
import { Screen } from '../../components/Screen';
import { Loading, useLoaded } from '../../components/Spinner';
import { Surface } from '../../components/ui';
import { type EntryRow, listEntries } from '../../db/entries';
import { dayStamp, monthLabel, monthName, monthOf, monthRange, today } from '../../rules/dates';
import { type Theme } from '../../theme';
import { useStyles, useTheme } from '../../prefs';

export default function EntriesScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const [month, setMonth] = useState(() => monthOf(today()));
  const [todayDate, setTodayDate] = useState(today);
  // Rows remember their month: nothing shows until the picked month's rows are in, never a false "none" or last month's rows.
  const [loaded, setLoaded] = useState<{ month: string; entries: EntryRow[] } | null>(null);

  // Reload on coming back into view (e.g. after logging an Entry) and on a month change.
  useFocusEffect(
    useCallback(() => {
      let live = true; // a slower, older load must not land after a newer one
      setTodayDate(today());
      listEntries(db, monthRange(month)).then((entries) => live && setLoaded({ month, entries }));
      return () => {
        live = false;
      };
    }, [db, month]),
  );

  // Rows arrive newest day first, so a new section starts whenever the date changes.
  const sections: { date: string; data: EntryRow[] }[] = [];
  const shown = useLoaded(loaded?.month === month);
  const entries = shown && loaded ? loaded.entries : null;
  for (const e of entries ?? []) {
    if (sections.at(-1)?.date !== e.date) sections.push({ date: e.date, data: [] });
    sections.at(-1)!.data.push(e);
  }

  return (
    <Screen header={{ title: monthName(month), right: <MonthSwitcher month={month} currentMonth={monthOf(todayDate)} onChange={setMonth} /> }}>
      {!entries && <Loading />}
      {entries?.length === 0 && (
        <Surface>
          <Text style={t.type.bodySmall}>
            {month === monthOf(todayDate) ? 'Nothing logged yet this month. Tap + to add one.' : `No Entries in ${monthLabel(month)}.`}
          </Text>
        </Surface>
      )}
      {sections.map((s) => {
        const [day, date] = dayStamp(s.date, todayDate).split(' ');
        return (
          <View key={s.date} style={styles.day}>
            <View style={styles.dayHead} accessibilityRole="header" accessible accessibilityLabel={`${day} ${date}`}>
              <Text style={[t.type.label, styles.dayName]}>{day}</Text>
              <Text style={t.type.label}>{date}</Text>
              <View style={styles.rule} />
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

const makeStyles = (t: Theme) => StyleSheet.create({
  day: { gap: 8 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 6, paddingHorizontal: 4 },
  dayName: { color: t.colors.text },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: t.colors.line },
  card: { paddingVertical: 0, paddingHorizontal: 14 },
});
