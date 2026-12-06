import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip, Chips } from '../../components/Chip';
import { Screen } from '../../components/Screen';
import { Input, Label, Pill, Surface, PRESSED } from '../../components/ui';
import { listAccounts } from '../../db/accounts';
import { currentBalance } from '../../rules/balance';
import { deleteGoal, type Goal, listGoals, saveGoal } from '../../db/goals';
import { dateStamp, toLocalDate, today } from '../../rules/dates';
import { goalRefusal } from '../../rules/goals';
import { formatAmount } from '../../rules/money';
import { fonts, type Theme } from '../../theme';
import { useAmounts, useStyles, useTheme } from '../../prefs';

type Row = Awaited<ReturnType<typeof listAccounts>>[number];

/** Adds a savings goal, or edits one when opened with ?id=… */
export default function GoalForm() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { text, amount } = useAmounts();
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [name, setName] = useState('');
  const [targetText, setTargetText] = useState('');
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [accounts, setAccounts] = useState<Row[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [pickingDate, setPickingDate] = useState(false);
  const [countExisting, setCountExisting] = useState(false); // newly picked Accounts start from ₱0 unless the user counts what's there
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listAccounts(db), listGoals(db)]).then(([rows, all]) => {
      setAccounts(rows);
      setGoals(all);
      const g = all.find((r) => r.id === id);
      if (!g) return;
      setName(g.name);
      setTargetText(formatAmount(g.target).slice(1)); // drop the ₱; the rest parses back
      setTargetDate(g.targetDate);
      setAccountIds(g.accountIds);
    });
  }, [db, id]);

  const goal = goals.find((g) => g.id === id);
  const linked = goal?.accountIds ?? [];
  const choices = accounts.filter((a) => !a.archived || linked.includes(a.id));
  const otherGoal = (a: Row) => goals.find((g) => g.id !== id && g.accountIds.includes(a.id));
  // Only savings Accounts (left out of today's number) can join; one already linked stays pickable so editing never drops it.
  const spending = (a: Row) => a.inDaily === 1 && !linked.includes(a.id);
  const pickable = choices.filter((a) => !otherGoal(a) && !spending(a));
  const added = accounts.filter((a) => accountIds.includes(a.id) && !linked.includes(a.id));
  const addedBalance = added.reduce((sum, a) => sum + currentBalance(a), 0);
  const countsInDaily = accounts.some((a) => accountIds.includes(a.id) && a.inDaily === 1 && !a.archived); // archived ones never count in today's number
  const [busy, setBusy] = useState(false); // a second tap mid-save would roll back the first save's transaction

  function toggle(accountId: string) {
    setAccountIds((ids) => (ids.includes(accountId) ? ids.filter((i) => i !== accountId) : [...ids, accountId]));
  }

  function confirmDelete() {
    if (!id) return;
    Alert.alert('Delete this goal?', 'Your Accounts and Entries stay as they are.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteGoal(db, id);
            router.back();
          } catch (e) {
            setError(`Couldn't delete: ${e instanceof Error ? e.message : String(e)}`);
          }
        },
      },
    ]);
  }

  async function save() {
    if (busy) return;
    const checked = goalRefusal({ name, targetText, accountIds });
    if (!checked.ok) return setError(checked.error);
    setBusy(true);
    try {
      // Accounts already in the goal keep their starting point; new ones start at today's balance unless counted.
      const balanceOf = (accountId: string) => currentBalance(accounts.find((a) => a.id === accountId)!);
      const baselines = Object.fromEntries(accountIds.map((a) => [a, linked.includes(a) ? (goal?.baselines[a] ?? 0) : countExisting ? 0 : balanceOf(a)]));
      await saveGoal(db, { id, name: checked.name, target: checked.target, targetDate, accountIds, baselines });
      router.back();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/UNIQUE/.test(msg) ? 'One of these Accounts is already in another goal.' : `Couldn't save: ${msg}`);
      setBusy(false);
    }
  }

  return (
    <Screen header={{ crumb: id ? 'KEPLER / EDIT GOAL' : 'KEPLER / NEW GOAL', back: true }}>
      <Surface style={styles.form}>
        <View style={styles.field}>
          <Label>Name</Label>
          <Input value={name} onChangeText={setName} placeholder="e.g. Laptop" autoFocus={!id} accessibilityLabel="Name" />
        </View>

        <View style={styles.field}>
          <Label>Target (₱)</Label>
          <Input value={targetText} onChangeText={setTargetText} keyboardType="decimal-pad" placeholder="0" selectTextOnFocus accessibilityLabel="Target in pesos" />
        </View>

        <View style={styles.field}>
          <Label>Target date</Label>
          <View style={styles.dateRow}>
            <Pressable onPress={() => setPickingDate(true)} style={({ pressed }) => pressed && PRESSED} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Target date, ${targetDate ? dateStamp(targetDate) : 'no date'}`} accessibilityHint="Opens a calendar">
              <Text style={styles.link}>{targetDate ? dateStamp(targetDate) : 'No date'}</Text>
            </Pressable>
            {targetDate && (
              <Pressable onPress={() => setTargetDate(null)} style={({ pressed }) => pressed && PRESSED} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear target date">
                <Text style={t.type.bodySmall}>Clear</Text>
              </Pressable>
            )}
          </View>
        </View>
        {pickingDate && (
          <DateTimePicker
            value={targetDate ? toLocalDate(targetDate) : new Date()}
            mode="date"
            minimumDate={new Date()}
            onChange={(event, picked) => {
              setPickingDate(false);
              if (event.type === 'set' && picked) setTargetDate(today(picked));
            }}
          />
        )}

        <View style={styles.field}>
          <Label>Accounts</Label>
          <Chips>
            {choices.map((a) => {
              const other = otherGoal(a);
              const label = other ? `${a.name} · ${other.name}` : spending(a) ? `${a.name} · counts in today's number` : a.archived ? `${a.name} (archived)` : a.name;
              return <Chip key={a.id} role="checkbox" label={label} selected={accountIds.includes(a.id)} disabled={!!other || spending(a)} onPress={() => toggle(a.id)} />;
            })}
          </Chips>
          {pickable.length === 0 && (
            <Text style={t.type.bodySmall}>No Account is set aside for saving yet. Switch off &quot;Count in today&apos;s number&quot; in one, or add a new Account for your savings.</Text>
          )}
          {addedBalance > 0 && (
            <View style={styles.field}>
              <Text style={t.type.body}>Count the {amount(addedBalance)} already in {added.map((a) => a.name).join(' and ')}?</Text>
              <Chips>
                <Chip label="Start from ₱0" selected={!countExisting} onPress={() => setCountExisting(false)} />
                <Chip label="Count it" selected={countExisting} onPress={() => setCountExisting(true)} />
              </Chips>
            </View>
          )}
          {countsInDaily && (
            <Text style={t.type.bodySmall}>This Account counts in today&apos;s number, so its savings look spendable. You can switch that off in the Account.</Text>
          )}
        </View>

        {error && <Text style={[t.type.body, styles.error]}>{text(error)}</Text>}
      </Surface>

      <Pill label="Save" onPress={save} arrow disabled={busy} />
      {id && <Pill label="Delete goal" onPress={confirmDelete} variant="outline" />}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  form: { gap: 14 },
  field: { gap: 8 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  link: { fontFamily: fonts.medium, fontSize: 15, color: t.colors.text },
  error: { color: t.colors.danger },
});
