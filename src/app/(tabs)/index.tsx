import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTabBarSpace } from '../../components/TabBar';
import { EntryItem } from '../../components/EntryItem';
import { type Account, listAccounts } from '../../db/accounts';
import { getBackupStatus } from '../../db/backup';
import { monthSpending } from '../../db/budget';
import { type Category, listCategories } from '../../db/categories';
import { type EntryRow, listEntries } from '../../db/entries';
import { type AccountTotals, currentBalance } from '../../rules/balance';
import { needsBackupNudge } from '../../rules/backup';
import { type MonthSpending, overLines } from '../../rules/budget';
import { monthOf, monthRange, today } from '../../rules/dates';
import { formatAmount } from '../../rules/money';

type Home = {
  nudge: boolean;
  spending: MonthSpending;
  quickLog: Category[];
  accounts: (Account & AccountTotals)[];
  entries: EntryRow[];
};

/** The key number first, then the fastest way to log. */
export default function HomeScreen() {
  const db = useSQLiteContext();
  const tabSpace = useTabBarSpace();
  const [home, setHome] = useState<Home | null>(null);

  // Reload on coming back into view, so every save, edit or delete shows here at once.
  useFocusEffect(
    useCallback(() => {
      const month = monthOf(today());
      Promise.all([getBackupStatus(db), monthSpending(db, month), listCategories(db, 'expense'), listAccounts(db), listEntries(db, monthRange(month))]).then(
        ([backup, spending, categories, accounts, entries]) =>
          setHome({
            nudge: !!backup && needsBackupNudge(backup, new Date()),
            spending,
            quickLog: categories.filter((c) => !c.archived).slice(0, 5),
            accounts: accounts.filter((a) => !a.archived),
            entries: entries.slice(0, 5),
          }),
      );
    }, [db]),
  );

  if (!home) return null;
  const { spending } = home;
  const left = spending.budget === null ? 0 : spending.budget - spending.spent;

  return (
    <ScrollView contentContainerStyle={[styles.container, { paddingBottom: tabSpace }]}>
      {home.nudge && (
        <Pressable style={styles.nudge} onPress={() => router.push('/backup')} accessibilityRole="button">
          <Text style={styles.nudgeTitle}>Back up your data</Text>
          <Text>You have changes that aren’t in a Backup yet. Tap to back up now.</Text>
        </Pressable>
      )}

      <Pressable onPress={() => router.navigate('/budget')} accessibilityRole="button" accessibilityHint="Opens Budget">
        {spending.budget === null ? (
          <Text style={styles.link}>Set a monthly budget ›</Text>
        ) : (
          <>
            <Text style={[styles.big, left < 0 && styles.over]}>{left < 0 ? `${formatAmount(-left)} over` : `${formatAmount(left)} left`}</Text>
            <Text style={styles.sub}>
              {formatAmount(spending.spent)} of {formatAmount(spending.budget)} spent
            </Text>
          </>
        )}
      </Pressable>
      {overLines(spending).map((l) => (
        <Text key={l.name} style={styles.over}>
          {l.name}: {formatAmount(l.over)} over
        </Text>
      ))}

      <Text style={styles.heading}>Quick log</Text>
      <View style={styles.quickLog}>
        {home.quickLog.map((c) => (
          <Pressable
            key={c.id}
            style={styles.quickButton}
            onPress={() => router.push({ pathname: '/entry', params: { categoryId: c.id } })}
            accessibilityRole="button"
            accessibilityHint={`Logs a ${c.name} Expense`}
          >
            <Text>{c.name}</Text>
          </Pressable>
        ))}
      </View>

      {home.accounts.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
          {home.accounts.map((a) => {
            const balance = currentBalance(a);
            return (
              <Pressable key={a.id} style={styles.account} onPress={() => router.push('/accounts')} accessibilityRole="button" accessibilityHint="Opens Accounts">
                <Text style={styles.accountName}>{a.name}</Text>
                <Text style={[styles.balance, balance < 0 && styles.over]}>{formatAmount(balance)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <Text style={styles.heading}>This month</Text>
      {home.entries.length === 0 ? <Text style={styles.sub}>No Entries yet this month.</Text> : home.entries.map((e) => <EntryItem key={e.id} entry={e} />)}
      <Pressable onPress={() => router.navigate('/entries')} accessibilityRole="button">
        <Text style={styles.link}>See all entries ›</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  nudge: { padding: 16, borderRadius: 8, backgroundColor: '#fff3e0', gap: 4 },
  nudgeTitle: { fontSize: 16, fontWeight: '600' },
  big: { fontSize: 36, fontWeight: '700' },
  sub: { fontSize: 15, opacity: 0.6 },
  over: { color: '#c62828', fontWeight: '600' },
  heading: { fontSize: 14, fontWeight: '600', opacity: 0.6, marginTop: 16 },
  quickLog: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickButton: { borderWidth: 1, borderColor: '#999', borderRadius: 16, paddingVertical: 10, paddingHorizontal: 16 },
  strip: { gap: 8, paddingVertical: 8 },
  account: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, minWidth: 110 },
  accountName: { fontSize: 13, opacity: 0.6 },
  balance: { fontSize: 16, fontWeight: '600' },
  link: { fontSize: 16, color: '#1565c0', paddingVertical: 12 },
});
