import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EntryRow } from '../db/entries';
import { HIDDEN_AMOUNT } from '../rules/money';
import { fonts, radii, type Theme } from '../theme';
import { useAmounts, useStyles, useTheme } from '../prefs';
import { PRESSED } from './ui';
import { CategoryIcon } from './CategoryIcon';

/** − for an Expense, + for an Income, no sign for a Transfer: its money stays in the user's Accounts. */
function signedAmount({ kind, amount }: EntryRow, show: (centavos: number) => string) {
  if (kind === 'expense') return show(-amount);
  const shown = show(amount);
  return kind === 'income' && shown !== HIDDEN_AMOUNT ? `+${shown}` : shown;
}

/**
 * One Entry in a card: round icon, name, detail and amount. Tapping it opens its edit form. `divider` draws the hairline above it.
 * `spent` (centavos) shows that as the amount instead, e.g. a Transfer's fee in Where it went's Fees list.
 */
export function EntryItem({ entry: e, divider = false, spent }: { entry: EntryRow; divider?: boolean; spent?: number }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount } = useAmounts();
  const transfer = e.kind === 'transfer';
  const detail = [transfer ? e.fee && `Fee ${amount(e.fee)}` : e.accountName, e.note].filter(Boolean).join(' · ');
  return (
    <Pressable style={({ pressed }) => [styles.row, divider && styles.divider, pressed && PRESSED]} onPress={() => router.push({ pathname: '/entry', params: { id: e.id } })} accessibilityRole="button">
      <View style={styles.disc}>
        <CategoryIcon icon={transfer ? 'transfer' : e.categoryIcon} size={17} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>{transfer ? `${e.accountName} → ${e.toAccountName}` : e.categoryName}</Text>
        {/* No detail (a Transfer with no fee or note): no empty line, so the name centres on the icon. */}
        {detail !== '' && <Text style={styles.detail} numberOfLines={1}>{detail}</Text>}
      </View>
      <Text style={t.type.mono}>{spent === undefined ? signedAmount(e, amount) : amount(-spent)}</Text>
    </Pressable>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  disc: { width: 36, height: 36, borderRadius: radii.pill, backgroundColor: t.colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.medium, fontSize: 15, color: t.colors.text },
  detail: { fontFamily: fonts.regular, fontSize: 12, color: t.colors.muted },
});
