import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

import { type EntryRow, listEntries } from '../../db/entries';
import { addMonths, dayLabel, monthLabel, monthOf, monthRange, today } from '../../rules/dates';
import { formatAmount } from '../../rules/money';

/** − for an Expense, + for an Income, no sign for a Transfer: its money stays in the user's Accounts. */
function signedAmount({ kind, amount }: EntryRow) {
  if (kind === 'expense') return formatAmount(-amount);
  return kind === 'income' ? `+${formatAmount(amount)}` : formatAmount(amount);
}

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

  const atCurrentMonth = month >= monthOf(todayDate);

  return (
    <View style={styles.container}>
      <View style={styles.switcher}>
        <Pressable onPress={() => setMonth(addMonths(month, -1))} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={12}>
          <MaterialIcons name="chevron-left" size={28} />
        </Pressable>
        <Text style={styles.month}>{monthLabel(month)}</Text>
        <Pressable
          onPress={() => setMonth(addMonths(month, 1))}
          disabled={atCurrentMonth}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityState={{ disabled: atCurrentMonth }}
          hitSlop={12}
          style={atCurrentMonth && styles.disabled}
        >
          <MaterialIcons name="chevron-right" size={28} />
        </Pressable>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        renderSectionHeader={({ section }) => <Text style={styles.day}>{dayLabel(section.date, todayDate)}</Text>}
        renderItem={({ item: e }) => (
          <Pressable style={styles.row} onPress={() => router.push({ pathname: '/entry', params: { id: e.id } })} accessibilityRole="button">
            <View style={styles.rowText}>
              <Text style={styles.category}>{e.kind === 'transfer' ? `${e.accountName} → ${e.toAccountName}` : e.categoryName}</Text>
              <Text style={styles.detail} numberOfLines={1}>
                {[e.kind === 'transfer' ? e.fee && `Fee ${formatAmount(e.fee)}` : e.accountName, e.note].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <Text style={styles.amount}>{signedAmount(e)}</Text>
          </Pressable>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No Entries in {monthLabel(month)}.</Text>}
        contentContainerStyle={styles.list}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, paddingVertical: 12 },
  month: { fontSize: 18, fontWeight: '600', minWidth: 100, textAlign: 'center' },
  disabled: { opacity: 0.25 },
  list: { paddingHorizontal: 16, paddingBottom: 16 },
  day: { fontSize: 14, fontWeight: '600', opacity: 0.6, paddingTop: 16, paddingBottom: 4, backgroundColor: '#f2f2f2' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowText: { flex: 1 },
  category: { fontSize: 16 },
  detail: { fontSize: 13, opacity: 0.6 },
  amount: { fontSize: 16 },
  empty: { textAlign: 'center', paddingTop: 48, opacity: 0.6 },
});
