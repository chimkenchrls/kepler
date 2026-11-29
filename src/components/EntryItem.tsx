import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EntryRow } from '../db/entries';
import { formatAmount } from '../rules/money';
import { colors, fonts, radii, type } from '../theme';
import { CategoryIcon } from './CategoryIcon';

/** − for an Expense, + for an Income, no sign for a Transfer: its money stays in the user's Accounts. */
function signedAmount({ kind, amount }: EntryRow) {
  if (kind === 'expense') return formatAmount(-amount);
  return kind === 'income' ? `+${formatAmount(amount)}` : formatAmount(amount);
}

/** One Entry in a card: round icon, name, detail and amount. Tapping it opens its edit form. `divider` draws the hairline above it. */
export function EntryItem({ entry: e, divider = false }: { entry: EntryRow; divider?: boolean }) {
  const transfer = e.kind === 'transfer';
  return (
    <Pressable style={[styles.row, divider && styles.divider]} onPress={() => router.push({ pathname: '/entry', params: { id: e.id } })} accessibilityRole="button">
      <View style={styles.disc}>
        <CategoryIcon icon={transfer ? 'transfer' : e.categoryIcon} size={17} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>{transfer ? `${e.accountName} → ${e.toAccountName}` : e.categoryName}</Text>
        <Text style={styles.detail} numberOfLines={1}>
          {[transfer ? e.fee && `Fee ${formatAmount(e.fee)}` : e.accountName, e.note].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Text style={type.mono}>{signedAmount(e)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  disc: { width: 36, height: 36, borderRadius: radii.pill, backgroundColor: colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  detail: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
});
