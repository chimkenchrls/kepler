import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, ToastAndroid, View } from 'react-native';

import { Chip, Chips } from '../components/Chip';
import { listAccounts } from '../db/accounts';
import { type Category, listCategories } from '../db/categories';
import { addEntry } from '../db/entries';
import { getSetting } from '../db/settings';
import { addDays, toLocalDate, today } from '../rules/dates';
import { type EntryForm, validateEntry } from '../rules/entries';
import { formatAmount } from '../rules/money';

const KINDS = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']] as const;

/** The add form for all three kinds of Entry. */
export default function EntryScreen() {
  const db = useSQLiteContext();
  const [categories, setCategories] = useState<Record<'expense' | 'income', Category[]>>({ expense: [], income: [] });
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  // The form's starting values, to tell whether anything changed.
  const [start, setStart] = useState(() => ({ date: today(), accountId: null as string | null }));
  const [form, setForm] = useState<EntryForm>({
    kind: 'expense', amountText: '', date: start.date, categoryId: null, accountId: null, toAccountId: null, feeText: '', note: '',
  });
  const [pickingDate, setPickingDate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const set = (changes: Partial<EntryForm>) => setForm((f) => ({ ...f, ...changes }));

  useEffect(() => {
    Promise.all([listCategories(db, 'expense'), listCategories(db, 'income'), listAccounts(db), getSetting(db, 'last_used_account')]).then(
      ([expense, income, accountRows, lastUsed]) => {
        setCategories({ expense, income });
        setAccounts(accountRows);
        // The last-used Account, unless it has since been archived.
        const accountId = accountRows.find((a) => a.id === lastUsed)?.id ?? accountRows[0]?.id ?? null;
        setStart((s) => ({ ...s, accountId }));
        setForm((f) => ({ ...f, accountId }));
      },
    );
  }, [db]);

  const changed =
    form.kind !== 'expense' || form.amountText !== '' || form.categoryId !== null || form.note !== '' ||
    form.date !== start.date || form.accountId !== start.accountId || form.toAccountId !== null || form.feeText !== '';

  usePreventRemove(changed && !leaving, ({ repeat }) =>
    Alert.alert('Discard changes?', undefined, [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]),
  );

  async function save() {
    const result = validateEntry(form, today());
    if (!result.ok) return setError(result.error);
    try {
      await addEntry(db, result.entry);
    } catch (e) {
      return setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
    setLeaving(true);
    ToastAndroid.show(`Saved ${formatAmount(result.entry.amount)}`, ToastAndroid.SHORT); // Android only (spec)
    router.back();
  }

  const isToday = form.date === today();

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Chips>
        {KINDS.map(([kind, label]) => (
          // The Categories differ per kind, so a kind change clears the pick.
          <Chip key={kind} label={label} selected={form.kind === kind} onPress={() => set({ kind, categoryId: null })} />
        ))}
      </Chips>

      <Text style={styles.label}>Amount (₱)</Text>
      <TextInput
        style={[styles.input, styles.amount]}
        value={form.amountText}
        onChangeText={(amountText) => set({ amountText })}
        keyboardType="decimal-pad"
        placeholder="0"
        autoFocus
      />

      {form.kind !== 'transfer' && (
        <>
          <Text style={styles.label}>Category</Text>
          <Chips>
            {categories[form.kind].map((c) => (
              <Chip key={c.id} label={c.name} selected={form.categoryId === c.id} onPress={() => set({ categoryId: c.id })} />
            ))}
          </Chips>
        </>
      )}

      <Text style={styles.label}>{form.kind === 'transfer' ? 'From' : 'Account'}</Text>
      <Chips>
        {accounts.map((a) => (
          <Chip key={a.id} label={a.name} selected={form.accountId === a.id} onPress={() => set({ accountId: a.id })} />
        ))}
      </Chips>

      {form.kind === 'transfer' && (
        <>
          <Text style={styles.label}>To</Text>
          <Chips>
            {accounts.map((a) => (
              <Chip key={a.id} label={a.name} selected={form.toAccountId === a.id} onPress={() => set({ toAccountId: a.id })} />
            ))}
          </Chips>

          <Text style={styles.label}>Fee (₱, optional)</Text>
          <TextInput style={styles.input} value={form.feeText} onChangeText={(feeText) => set({ feeText })} keyboardType="decimal-pad" placeholder="0" />
        </>
      )}

      <Text style={styles.label}>Date</Text>
      <View style={styles.dateRow}>
        <Pressable onPress={() => set({ date: addDays(form.date, -1) })} accessibilityRole="button" accessibilityLabel="Day before" hitSlop={8}>
          <MaterialIcons name="chevron-left" size={32} />
        </Pressable>
        <Pressable style={styles.dateButton} onPress={() => setPickingDate(true)} accessibilityRole="button" accessibilityHint="Opens a calendar">
          <Text style={styles.dateText}>
            {isToday ? 'Today' : toLocalDate(form.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => set({ date: addDays(form.date, 1) })}
          disabled={isToday}
          style={isToday && styles.disabled}
          accessibilityRole="button"
          accessibilityLabel="Day after"
          accessibilityState={{ disabled: isToday }}
          hitSlop={8}
        >
          <MaterialIcons name="chevron-right" size={32} />
        </Pressable>
      </View>
      {pickingDate && (
        <DateTimePicker
          value={toLocalDate(form.date)}
          mode="date"
          maximumDate={new Date()}
          onChange={(event, picked) => {
            setPickingDate(false);
            if (event.type === 'set' && picked) set({ date: today(picked) });
          }}
        />
      )}

      <Text style={styles.label}>Note (optional)</Text>
      <TextInput style={styles.input} value={form.note} onChangeText={(note) => set({ note })} placeholder="e.g. Jollibee with officemates" />

      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable style={styles.save} onPress={save} accessibilityRole="button">
        <Text style={styles.saveText}>Save</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  label: { fontSize: 14, marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 16 },
  amount: { fontSize: 28 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateButton: { flex: 1, borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, alignItems: 'center' },
  dateText: { fontSize: 16 },
  disabled: { opacity: 0.3 },
  error: { color: '#c62828', marginTop: 8 },
  save: { marginTop: 16, backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
