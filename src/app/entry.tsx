import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, ToastAndroid, View } from 'react-native';

import { Chip, Chips } from '../components/Chip';
import { listAccounts } from '../db/accounts';
import { monthSpending } from '../db/budget';
import { type Category, listCategories } from '../db/categories';
import { addEntry, deleteEntry, type EntryRow, getEntry, updateEntry } from '../db/entries';
import { getSetting } from '../db/settings';
import { newlyOver } from '../rules/budget';
import { addDays, monthOf, shortDate, toLocalDate, today } from '../rules/dates';
import { type EntryForm, switchKind, validateEntry } from '../rules/entries';
import { lockHint } from '../rules/lifecycle';
import { formatAmount } from '../rules/money';

const KINDS = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']] as const;

type Item = { id: string; name: string; archived: number };
const chipLabel = (item: Item) => (item.archived ? `${item.name} (Archived)` : item.name);

/** Adds an Entry of any kind (an Expense in ?categoryId=… when given, for Home's Quick log), or edits one when opened with ?id=… */
export default function EntryScreen() {
  const db = useSQLiteContext();
  const { id, categoryId } = useLocalSearchParams<{ id?: string; categoryId?: string }>();
  const [categories, setCategories] = useState<Record<'expense' | 'income', Category[]>>({ expense: [], income: [] });
  const [accounts, setAccounts] = useState<Item[]>([]);
  const [saved, setSaved] = useState<EntryRow | null>(null); // the Entry being edited, as stored
  // The form's starting values, to tell whether anything changed.
  const [start, setStart] = useState<EntryForm>(() => ({
    kind: 'expense', amountText: '', date: today(), categoryId: categoryId ?? null, accountId: null, toAccountId: null, feeText: '', note: '',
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
        const active = accountRows.filter((a) => !a.archived);
        const accountId = active.find((a) => a.id === lastUsed)?.id ?? active[0]?.id ?? null;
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

  // Archived items are offered only where they are this Entry's own.
  const own = saved ? [saved.accountId, saved.toAccountId, saved.categoryId] : [];
  const offered = (items: Item[]) => items.filter((i) => !i.archived || own.includes(i.id));
  const archived = new Set([...accounts, ...categories.expense, ...categories.income].filter((i) => i.archived).map((i) => i.id));
  const hint = lockHint(accounts.filter((a) => a.id === saved?.accountId || a.id === saved?.toAccountId).map((a) => ({ name: a.name, archived: a.archived === 1 })));
  const locked = hint !== null;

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
    const result = validateEntry(form, today(), { archived, saved: saved ?? undefined });
    if (!result.ok) return setError(result.error);
    // Only the Entry's own month can newly go over: a date moved out of a month only lowers that month.
    const month = monthOf(result.entry.date);
    let before;
    try {
      before = await monthSpending(db, month);
      await (id ? updateEntry(db, id, result.entry) : addEntry(db, result.entry));
    } catch (e) {
      return setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
    // Saved already, so a failed re-read only skips the warning.
    const after = await monthSpending(db, month).catch(() => null);
    const warning = after && newlyOver(month, before, after, monthOf(today()));
    const message = `Saved ${formatAmount(result.entry.amount)}`;
    leave(warning ? `${message}. ${warning}.` : message, warning ? ToastAndroid.LONG : ToastAndroid.SHORT);
  }

  function leave(message: string, duration: number = ToastAndroid.SHORT) {
    setLeaving(true);
    ToastAndroid.show(message, duration); // Android only (spec)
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
          <Chip key={kind} label={label} selected={form.kind === kind} onPress={() => setForm((f) => switchKind(f, kind))} disabled={locked} />
        ))}
      </Chips>
      {hint && <Text style={styles.hint}>{hint}</Text>}

      <Text style={styles.label}>Amount (₱)</Text>
      <TextInput
        style={[styles.input, styles.amount, locked && styles.locked]}
        editable={!locked}
        value={form.amountText}
        onChangeText={(amountText) => set({ amountText })}
        keyboardType="decimal-pad"
        placeholder="0"
        autoFocus={!id}
        returnKeyType="done"
        onSubmitEditing={save} // the keyboard's Done saves: Home's Quick log logs ₱40 in 4 taps even with Save hidden behind the keyboard
      />

      {form.kind !== 'transfer' && (
        <>
          <Text style={styles.label}>Category</Text>
          <Chips>
            {offered(categories[form.kind]).map((c) => (
              <Chip key={c.id} label={chipLabel(c)} selected={form.categoryId === c.id} onPress={() => set({ categoryId: c.id })} />
            ))}
          </Chips>
        </>
      )}

      <Text style={styles.label}>{form.kind === 'transfer' ? 'From' : 'Account'}</Text>
      <Chips>
        {offered(accounts).map((a) => (
          <Chip key={a.id} label={chipLabel(a)} selected={form.accountId === a.id} onPress={() => set({ accountId: a.id })} disabled={locked} />
        ))}
      </Chips>

      {form.kind === 'transfer' && (
        <>
          <Text style={styles.label}>To</Text>
          <Chips>
            {offered(accounts).map((a) => (
              <Chip key={a.id} label={chipLabel(a)} selected={form.toAccountId === a.id} onPress={() => set({ toAccountId: a.id })} disabled={locked} />
            ))}
          </Chips>

          <Text style={styles.label}>Fee (₱, optional)</Text>
          <TextInput style={[styles.input, locked && styles.locked]} editable={!locked} value={form.feeText} onChangeText={(feeText) => set({ feeText })} keyboardType="decimal-pad" placeholder="0" />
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
        <Pressable
          style={[styles.delete, locked && styles.locked]}
          onPress={confirmDelete}
          disabled={locked}
          accessibilityRole="button"
          accessibilityState={{ disabled: locked }}
        >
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
  locked: { opacity: 0.5 },
  hint: { fontSize: 13, opacity: 0.7 },
  error: { color: '#c62828', marginTop: 8 },
  save: { marginTop: 16, backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  delete: { borderWidth: 1, borderColor: '#c62828', borderRadius: 8, padding: 14, alignItems: 'center' },
  deleteText: { color: '#c62828', fontSize: 16, fontWeight: '600' },
});
