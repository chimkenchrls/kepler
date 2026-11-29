import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EntryRow } from '../db/entries';
import { formatAmount } from '../rules/money';

/** − for an Expense, + for an Income, no sign for a Transfer: its money stays in the user's Accounts. */
function signedAmount({ kind, amount }: EntryRow) {
  if (kind === 'expense') return formatAmount(-amount);
  return kind === 'income' ? `+${formatAmount(amount)}` : formatAmount(amount);
}

/** One Entry in a list. Tapping it opens its edit form. */
export function EntryItem({ entry: e }: { entry: EntryRow }) {
  return (
    <Pressable style={styles.row} onPress={() => router.push({ pathname: '/entry', params: { id: e.id } })} accessibilityRole="button">
      <View style={styles.rowText}>
        <Text style={styles.category}>{e.kind === 'transfer' ? `${e.accountName} → ${e.toAccountName}` : e.categoryName}</Text>
        <Text style={styles.detail} numberOfLines={1}>
          {[e.kind === 'transfer' ? e.fee && `Fee ${formatAmount(e.fee)}` : e.accountName, e.note].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Text style={styles.amount}>{signedAmount(e)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowText: { flex: 1 },
  category: { fontSize: 16 },
  detail: { fontSize: 13, opacity: 0.6 },
  amount: { fontSize: 16 },
});
