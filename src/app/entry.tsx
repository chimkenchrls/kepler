import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, ToastAndroid, View } from 'react-native';

import { Chip, Chips } from '../components/Chip';
import { listAccounts } from '../db/accounts';
import { type Category, listCategories } from '../db/categories';
import { addEntry, deleteEntry, type EntryRow, getEntry, updateEntry } from '../db/entries';
import { getSetting } from '../db/settings';
import { addDays, shortDate, toLocalDate, today } from '../rules/dates';
import { type EntryForm, switchKind, validateEntry } from '../rules/entries';
import { formatAmount } from '../rules/money';

const KINDS = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']] as const;

/** Adds an Entry of any kind, or edits one when opened with ?id=… */
export default function EntryScreen() {
  const db = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [categories, setCategories] = useState<Record<'expense' | 'income', Category[]>>({ expense: [], income: [] });
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [saved, setSaved] = useState<EntryRow | null>(null); // the Entry being edited, as stored
  // The form's starting values, to tell whether anything changed.
  const [start, setStart] = useState<EntryForm>(() => ({
    kind: 'expense', amountText: '', date: today(), categoryId: null, accountId: null, toAccountId: null, feeText: '', note: '',
  }));
  const [form, setForm] = useState<EntryForm>(start);
  const [pickingDate, setPickingDate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const set = (changes: Partial<EntryForm>) => setForm((f) => ({ ...f, ...changes }));

  useEffect(() => {
    Promise.all([listCategories(db, 'expense'), listCategories(db, 'income'), listAccounts(db), getSetting(db, 'last_used_account')]).then(
      ([expense, income, accountRows, lastUsed]) => {
        setCategories({ expense, income });
        setAccounts(accountRows);
        if (id) return;
        // The last-used Account, unless it has since been archived.
        const accountId = accountRows.find((a) => a.id === lastUsed)?.id ?? accountRows[0]?.id ?? null;
        setStart((s) => ({ ...s, accountId }));
        setForm((f) => ({ ...f, accountId }));
      },
    );
    if (!id) return;
    getEntry(db, id).then((e) => {
      if (!e) return;
      setSaved(e);
      const pesos = (centavos: number) => formatAmount(centavos).slice(1); // drop the ₱; the rest parses back
      const loaded: EntryForm = {
        kind: e.kind, amountText: pesos(e.amount), date: e.date, categoryId: e.categoryId, accountId: e.accountId,
        toAccountId: e.toAccountId, feeText: e.fee ? pesos(e.fee) : '', note: e.note ?? '',
      };
      setStart(loaded);
      setForm(loaded);
    });
  }, [db, id]);

  const changed = (Object.keys(form) as (keyof EntryForm)[]).some((k) => form[k] !== start[k]);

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
      await (id ? updateEntry(db, id, result.entry) : addEntry(db, result.entry));
    } catch (e) {
      return setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
    leave(`Saved ${formatAmount(result.entry.amount)}`);
  }

  function leave(message: string) {
    setLeaving(true);
    ToastAndroid.show(message, ToastAndroid.SHORT); // Android only (spec)
    router.back();
  }

  function confirmDelete() {
    if (!id || !saved) return;
    const what = `${formatAmount(saved.amount)} ${saved.kind === 'transfer' ? `${saved.accountName} → ${saved.toAccountName}` : saved.categoryName}`;
    Alert.alert(`Delete ${what} on ${shortDate(saved.date)}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteEntry(db, id);
          } catch (e) {
            return setError(`Couldn't delete: ${e instanceof Error ? e.message : String(e)}`);
          }
          leave(`Deleted ${what}`);
        },
      },
    ]);
  }

  const isToday = form.date === today();

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: id ? 'Edit entry' : 'New entry' }} />
      <Chips>
        {KINDS.map(([kind, label]) => (
          <Chip key={kind} label={label} selected={form.kind === kind} onPress={() => setForm((f) => switchKind(f, kind))} />
        ))}
      </Chips>

      <Text style={styles.label}>Amount (₱)</Text>
      <TextInput
        style={[styles.input, styles.amount]}
        value={form.amountText}
        onChangeText={(amountText) => set({ amountText })}
        keyboardType="decimal-pad"
        placeholder="0"
        autoFocus={!id}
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

      {id && (
        <Pressable style={styles.delete} onPress={confirmDelete} accessibilityRole="button">
          <Text style={styles.deleteText}>Delete</Text>
        </Pressable>
      )}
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
  delete: { borderWidth: 1, borderColor: '#c62828', borderRadius: 8, padding: 14, alignItems: 'center' },
  deleteText: { color: '#c62828', fontSize: 16, fontWeight: '600' },
});
