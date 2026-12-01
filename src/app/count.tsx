import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip, Chips } from '../components/Chip';
import { Screen } from '../components/Screen';
import { Input, Label, Pill, Surface } from '../components/ui';
import { type Account, listAccounts } from '../db/accounts';
import { type Category, listCategories } from '../db/categories';
import { addEntry } from '../db/entries';
import { getSetting } from '../db/settings';
import { type AccountTotals, currentBalance } from '../rules/balance';
import { countGap } from '../rules/count';
import { today } from '../rules/dates';
import { formatAmount, parseAmount } from '../rules/money';
import { colors, fonts, type } from '../theme';

type Kind = 'expense' | 'income';

/** Count an Account's real money; the gap is logged as one Expense or Income (Untracked unless the user picks a Category). Opened with ?accountId=… to preset one. */
export default function Count() {
  const db = useSQLiteContext();
  const { accountId: preset } = useLocalSearchParams<{ accountId?: string }>();
  const [accounts, setAccounts] = useState<(Account & AccountTotals)[]>([]);
  const [categories, setCategories] = useState<Record<Kind, Category[]>>({ expense: [], income: [] });
  const [accountId, setAccountId] = useState<string | null>(null);
  // The picked Category for each kind, so a gap that flips while typing keeps each side's pick.
  const [picked, setPicked] = useState<Record<Kind, string | null>>({ expense: null, income: null });
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listAccounts(db), listCategories(db, 'expense'), listCategories(db, 'income'), getSetting(db, 'untracked_expense'), getSetting(db, 'untracked_income')]).then(
      ([accountRows, expenseRows, incomeRows, untrackedExpense, untrackedIncome]) => {
        const active = accountRows.filter((a) => !a.archived); // archived Accounts are always ₱0: nothing to count
        const expense = expenseRows.filter((c) => !c.archived);
        const income = incomeRows.filter((c) => !c.archived);
        setAccounts(active);
        setAccountId((active.find((a) => a.id === preset) ?? active.find((a) => a.kind === 'cash') ?? active[0])?.id ?? null);
        setCategories({ expense, income });
        // Preselect Untracked only while it's an active Category of that type; otherwise the user picks.
        const ifActive = (list: Category[], id: string | null) => (list.some((c) => c.id === id) ? id : null);
        setPicked({ expense: ifActive(expense, untrackedExpense), income: ifActive(income, untrackedIncome) });
      },
    );
  }, [db, preset]);

  const account = accounts.find((a) => a.id === accountId);
  const expected = account ? currentBalance(account) : 0;
  const counted = parseAmount(text, { allowZero: true });
  const gap = counted.ok ? countGap(expected, counted.centavos) : null;
  const categoryId = gap && gap.kind !== 'none' ? picked[gap.kind] : null;

  async function log() {
    if (!account || !counted.ok || !gap) return;
    if (gap.kind === 'none') return router.back();
    if (!categoryId || saving) return;
    setSaving(true);
    try {
      await addEntry(db, {
        kind: gap.kind, amount: gap.amount, date: today(), accountId: account.id, categoryId,
        note: `Wallet count: counted ${formatAmount(counted.centavos)}`,
      });
      router.back();
    } catch (e) {
      setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
      setSaving(false);
    }
  }

  return (
    <Screen header={{ crumb: 'KEPLER / ACCOUNTS', title: 'Count', back: true }}>
      <Surface style={styles.section}>
        <Label index={1}>Account</Label>
        {accounts.length === 0 ? (
          <Text style={type.bodySmall}>Add an Account first.</Text>
        ) : (
          <Chips>
            {accounts.map((a) => (
              <Chip key={a.id} label={a.name} selected={accountId === a.id} onPress={() => setAccountId(a.id)} />
            ))}
          </Chips>
        )}
      </Surface>

      {account && (
        <Surface style={styles.section}>
          <View style={styles.between}>
            <Label index={2}>Kepler thinks</Label>
            <Text style={[styles.amount, expected < 0 && styles.danger]}>{formatAmount(expected)}</Text>
          </View>
          <Label index={3}>You counted (₱)</Label>
          <Input
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            placeholder="0"
            autoFocus
            returnKeyType="done"
            onSubmitEditing={log} // the keyboard's Done logs, as on the Entry screen: the Pill may sit behind the keyboard
            accessibilityLabel="Counted amount in pesos"
          />
          {text.trim() !== '' && !counted.ok && <Text style={type.bodySmall}>{counted.error}</Text>}
          {gap && (
            <Text style={[type.body, styles.gap]}>
              {gap.kind === 'expense' ? `${formatAmount(gap.amount)} untracked`
                : gap.kind === 'income' ? `${formatAmount(gap.amount)} more than expected`
                : 'Matches. Nothing to log.'}
            </Text>
          )}
        </Surface>
      )}

      {account && gap && gap.kind !== 'none' && (
        <Surface style={styles.section}>
          <Label index={4}>{gap.kind === 'expense' ? 'Spent on' : 'Came in as'}</Label>
          <Chips>
            {categories[gap.kind].map((c) => (
              <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setPicked((p) => ({ ...p, [gap.kind]: c.id }))} />
            ))}
          </Chips>
          {!categoryId && <Text style={type.bodySmall}>Pick a Category to log it in.</Text>}
        </Surface>
      )}

      {error && <Text style={[type.body, styles.danger]}>{error}</Text>}

      {account && (
        <Pill
          label={gap?.kind === 'none' ? 'Done' : gap ? `Log ${formatAmount(gap.amount)}` : 'Log'}
          onPress={log}
          disabled={!gap || saving || (gap.kind !== 'none' && !categoryId)}
          arrow
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  amount: { ...type.mono, fontFamily: fonts.monoMedium, fontSize: 16 },
  gap: { fontFamily: fonts.semibold, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  danger: { color: colors.danger },
});
