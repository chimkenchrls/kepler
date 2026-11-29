import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';

import { EntryItem } from '../../components/EntryItem';
import { MonthSwitcher } from '../../components/MonthSwitcher';
import { useTabBarSpace } from '../../components/TabBar';
import { type EntryRow, listEntries } from '../../db/entries';
import { dayLabel, monthLabel, monthOf, monthRange, today } from '../../rules/dates';

export default function EntriesScreen() {
  const db = useSQLiteContext();
  const tabSpace = useTabBarSpace();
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
    <View style={styles.container}>
      <MonthSwitcher month={month} currentMonth={monthOf(todayDate)} onChange={setMonth} />

      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        renderSectionHeader={({ section }) => <Text style={styles.day}>{dayLabel(section.date, todayDate)}</Text>}
        renderItem={({ item }) => <EntryItem entry={item} />}
        ListEmptyComponent={<Text style={styles.empty}>No Entries in {monthLabel(month)}.</Text>}
        contentContainerStyle={[styles.list, { paddingBottom: tabSpace }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { paddingHorizontal: 16, paddingBottom: 16 },
  day: { fontSize: 14, fontWeight: '600', opacity: 0.6, paddingTop: 16, paddingBottom: 4, backgroundColor: '#f2f2f2' },
  empty: { textAlign: 'center', paddingTop: 48, opacity: 0.6 },
});
