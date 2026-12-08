import DateTimePicker from '@react-native-community/datetimepicker';
import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, ToastAndroid, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSingleFlight } from '../useSingleFlight';
import { CategoryIcon } from '../components/CategoryIcon';
import { Screen } from '../components/Screen';
import { Input, Label, Pill, Surface, PRESSED } from '../components/ui';
import { type Account, listAccounts } from '../db/accounts';
import { monthSpending } from '../db/budget';
import { type Category, listCategories } from '../db/categories';
import { addEntry, deleteEntry, type EntryRow, getEntry, updateEntry } from '../db/entries';
import { getSetting } from '../db/settings';
import { newlyOver } from '../rules/budget';
import { currentBalance, type AccountTotals } from '../rules/balance';
import { addDays, monthOf, shortDate, toLocalDate, today } from '../rules/dates';
import { type EntryForm, switchKind, validateEntry } from '../rules/entries';
import { lockHint } from '../rules/lifecycle';
import { formatAmount, parseAmount } from '../rules/money';
import { categoryGrid } from '../rules/picker';
import { fonts, radii, space, type Theme, THEMES } from '../theme';
import { useAmounts, useStyles, useTheme } from '../prefs';

const KINDS = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']] as const;

type Item = { id: string; name: string; archived: number };
type AccountRow = Item & Account & AccountTotals;
const itemLabel = (item: Item) => (item.archived ? `${item.name} (Archived)` : item.name);

// Spring for the grid opening and the sections below it moving: critically damped, settles in about 220 ms.
const layout = LinearTransition.springify().damping(36).stiffness(330);

/** Adds an Entry of any kind (an Expense in ?categoryId=… when given, for Home's Quick log), or edits one when opened with ?id=…
 * Orbi's card opens it with ?draft=…, and ?newId=… so the card can tell whether it was saved. */
export default function EntryScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount: shown, text } = useAmounts();
  const db = useSQLiteContext();
  const { id, categoryId, draft, newId } = useLocalSearchParams<{ id?: string; categoryId?: string; draft?: string; newId?: string }>();
  const [categories, setCategories] = useState<Record<'expense' | 'income', Category[]>>({ expense: [], income: [] });
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [saved, setSaved] = useState<EntryRow | null>(null); // the Entry being edited, as stored
  // The form's starting values, to tell whether anything changed.
  const [start, setStart] = useState<EntryForm>(() => {
    const blank: EntryForm = { kind: 'expense', amountText: '', date: today(), categoryId: categoryId ?? null, accountId: null, toAccountId: null, feeText: '', note: '' };
    if (!draft || id) return blank;
    try {
      const v = JSON.parse(draft);
      return v && typeof v === 'object' ? (v as EntryForm) : blank;
    } catch {
      return blank; // a hand-made kepler://entry?draft=x link
    }
  });
  const [form, setForm] = useState<EntryForm>(start);
  const [pickingDate, setPickingDate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [expanded, setExpanded] = useState(false); // the Category grid's More
  // Grid motion only after More/Less: opening Add (tens of times a day) and switching kind stay instant.
  const [animateGrid, setAnimateGrid] = useState(false);
  const insets = useSafeAreaInsets();
  const set = (changes: Partial<EntryForm>) => {
    setError(null);
    setForm((f) => ({ ...f, ...changes }));
  };

  useEffect(() => {
    Promise.all([listCategories(db, 'expense'), listCategories(db, 'income'), listAccounts(db), getSetting(db, 'last_used_account')]).then(
      ([expense, income, accountRows, lastUsed]) => {
        setCategories({ expense, income });
        setAccounts(accountRows);
        if (id || draft) return; // a draft already names its Account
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
  }, [db, id, draft]);

  // Motion is switched on or off a frame before the grid changes: a layout animation set in the same render as the change can miss it.
  function toggleGrid() {
    if (animateGrid) return setExpanded((e) => !e);
    setAnimateGrid(true);
    requestAnimationFrame(() => setExpanded((e) => !e));
  }
  function pickKind(kind: EntryForm['kind']) {
    setError(null);
    if (!animateGrid) return setForm((f) => switchKind(f, kind));
    setAnimateGrid(false);
    requestAnimationFrame(() => setForm((f) => switchKind(f, kind)));
  }

  const changed = (Object.keys(form) as (keyof EntryForm)[]).some((k) => form[k] !== start[k]);

  // Archived items are offered only where they are this Entry's own.
  const own = saved ? [saved.accountId, saved.toAccountId, saved.categoryId] : [];
  const offered = <T extends Item>(items: T[]) => items.filter((i) => !i.archived || own.includes(i.id));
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

  const run = useSingleFlight();

  async function save() {
    const result = validateEntry(form, today(), { archived, saved: saved ?? undefined });
    if (!result.ok) return setError(result.error);
    await run(async () => {
      // Only the Entry's own month can newly go over: a date moved out of a month only lowers that month.
      const month = monthOf(result.entry.date);
      let before;
      try {
        before = await monthSpending(db, month);
        await (id ? updateEntry(db, id, result.entry) : addEntry(db, result.entry, newId));
      } catch (e) {
        setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
      // Saved already, so a failed re-read only skips the warning.
      const after = await monthSpending(db, month).catch(() => null);
      const warning = after && newlyOver(month, before, after, monthOf(today()));
      const message = `Saved ${shown(result.entry.amount)}`;
      leave(warning ? `${message}. ${warning}.` : message, warning ? ToastAndroid.LONG : ToastAndroid.SHORT);
    }, true);
  }

  // After a save or a delete went through. The haptic confirms it even when the keyboard hides the Save pill.
  function leave(message: string, duration: number = ToastAndroid.SHORT) {
    performAndroidHapticsAsync(AndroidHaptics.Confirm).catch(() => {}); // no haptics engine: no buzz, nothing else changes
    setLeaving(true);
    ToastAndroid.show(text(message), duration); // Android only (spec)
    router.back();
  }

  function confirmDelete() {
    if (!id || !saved) return;
    const what = `${shown(saved.amount)} ${saved.kind === 'transfer' ? `${saved.accountName} → ${saved.toAccountName}` : saved.categoryName}`;
    Alert.alert(`Delete ${what} on ${shortDate(saved.date)}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          run(async () => {
            try {
              await deleteEntry(db, id);
            } catch (e) {
              setError(`Couldn't delete: ${e instanceof Error ? e.message : String(e)}`);
              return false;
            }
            leave(`Deleted ${what}`);
          }, true),
      },
    ]);
  }

  const isToday = form.date === today();
  const amount = parseAmount(form.amountText);

  const accountGrid = (selected: string | null, pick: (id: string) => void, label: string) => (
    <>
      <Label>{label}</Label>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {offered(accounts).map((a) => {
          const on = selected === a.id;
          const balance = currentBalance(a);
          return (
            <View key={a.id} style={styles.cell}>
              <Pressable
                style={({ pressed }) => [styles.account, on && styles.accountOn, locked && styles.locked, pressed && PRESSED]}
                onPress={() => pick(a.id)}
                disabled={locked}
                accessibilityRole="radio"
                accessibilityLabel={itemLabel(a)}
                accessibilityState={{ selected: on, disabled: locked }}
              >
                <Text style={[styles.accountName, on && styles.onText]} numberOfLines={1}>{itemLabel(a)}</Text>
                <Text style={[styles.accountBalance, on && styles.onMuted, balance < 0 && (on ? styles.onDanger : styles.danger)]} numberOfLines={1}>{shown(balance)}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </>
  );

  const save_ = (
    <View style={[styles.saveBar, { paddingBottom: insets.bottom + 24 }]}>
      {error && <Text style={[t.type.body, styles.error]} accessibilityLiveRegion="polite">{text(error)}</Text>}
      <View style={styles.saveShadow}>
        <Pill label={amount.ok && amount.centavos > 0 ? `Save ${formatAmount(amount.centavos)}` : 'Save'} onPress={save} arrow large />
      </View>
    </View>
  );

  return (
    <Screen
      header={{
        crumb: id ? 'KEPLER / EDIT ENTRY' : 'KEPLER / NEW ENTRY',
        left: (
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.close, pressed && PRESSED]} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}>
            <X size={16} color={t.colors.text} />
          </Pressable>
        ),
      }}
      overlay={save_}
      bottom={error ? 160 : 96}
    >
      <View style={[styles.segment, locked && styles.locked]} accessibilityRole="radiogroup" accessibilityLabel="Kind">
        {KINDS.map(([kind, label]) => {
          const on = form.kind === kind;
          return (
            <Pressable
              key={kind}
              style={({ pressed }) => [styles.segmentItem, on && styles.segmentOn, pressed && PRESSED]}
              onPress={() => pickKind(kind)}
              disabled={locked}
              accessibilityRole="radio"
              accessibilityState={{ selected: on, disabled: locked }}
            >
              <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {hint && <Text style={t.type.bodySmall}>{hint}</Text>}

      <View style={styles.amountBlock}>
        <Label>Amount</Label>
        <View style={styles.amountRow}>
          <Text style={styles.peso}>₱</Text>
          <TextInput
            style={[t.type.entryAmount, styles.amountInput, locked && styles.locked]}
            editable={!locked}
            value={form.amountText}
            onChangeText={(amountText) => set({ amountText })}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={t.colors.faint}
            cursorColor={t.colors.text}
            selectionColor={t.colors.muted}
            accessibilityLabel="Amount in pesos"
            autoFocus={!id}
            returnKeyType="done"
            onSubmitEditing={save} // the keyboard's Done saves: Home's Quick log logs ₱40 in 4 taps even with Save hidden behind the keyboard
          />
        </View>
      </View>

      {form.kind !== 'transfer' && <CategoryPicker
        items={offered(categories[form.kind])}
        picked={form.categoryId}
        onPick={(categoryId) => set({ categoryId })}
        expanded={expanded}
        animate={animateGrid}
        onToggle={toggleGrid}
      />}

      <Animated.View layout={animateGrid ? layout : undefined} style={styles.rest}>
        {accountGrid(form.accountId, (accountId) => set({ accountId }), form.kind === 'transfer' ? 'From' : 'Account')}

        {form.kind === 'transfer' && (
          <>
            {accountGrid(form.toAccountId, (toAccountId) => set({ toAccountId }), 'To')}
            <Label>Fee · optional</Label>
            <Input style={locked && styles.locked} editable={!locked} value={form.feeText} onChangeText={(feeText) => set({ feeText })} keyboardType="decimal-pad" placeholder="0" accessibilityLabel="Fee in pesos" />
          </>
        )}

        <Surface style={styles.dateNote}>
          <View style={styles.dateRow}>
            <Label>Date</Label>
            <View style={styles.dateControls}>
              <Pressable onPress={() => set({ date: addDays(form.date, -1) })} style={({ pressed }) => [styles.chevron, pressed && PRESSED]} accessibilityRole="button" accessibilityLabel="Day before">
                <ChevronLeft size={16} color={t.colors.text} />
              </Pressable>
              <Pressable style={({ pressed }) => [styles.datePill, pressed && PRESSED]} hitSlop={{ top: 8, bottom: 8 }} onPress={() => setPickingDate(true)} accessibilityRole="button" accessibilityHint="Opens a calendar">
                <Text style={styles.dateText}>
                  {isToday ? 'Today' : toLocalDate(form.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => set({ date: addDays(form.date, 1) })}
                disabled={isToday}
                style={({ pressed }) => [styles.chevron, isToday && styles.off, pressed && PRESSED]}
                accessibilityRole="button"
                accessibilityLabel="Day after"
                accessibilityState={{ disabled: isToday }}
              >
                <ChevronRight size={16} color={t.colors.text} />
              </Pressable>
            </View>
          </View>
          <View style={styles.noteRow}>
            <Label>Note</Label>
            <TextInput
              style={styles.noteInput}
              value={form.note}
              onChangeText={(note) => set({ note })}
              placeholder="e.g. Jollibee with officemates"
              placeholderTextColor={t.colors.faint}
              cursorColor={t.colors.text}
              selectionColor={t.colors.muted}
              accessibilityLabel="Note"
            />
          </View>
        </Surface>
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

        {id && <Pill label="Delete" variant="outline" onPress={confirmDelete} disabled={locked} />}
      </Animated.View>
    </Screen>
  );
}

/** 4-column icon grid: the first 7 plus More · N, expanding in place; see rules/picker. */
function CategoryPicker({ items, picked, onPick, expanded, animate, onToggle }: {
  items: (Item & { icon: string | null })[]; picked: string | null; onPick: (id: string) => void; expanded: boolean; animate: boolean; onToggle: () => void;
}) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { shown, more } = categoryGrid(items, picked, expanded);
  return (
    <Animated.View layout={animate ? layout : undefined} style={styles.rest}>
      <Label>Category</Label>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Category">
        {shown.map((c) => {
          const on = picked === c.id;
          return (
            <Animated.View key={c.id} style={styles.cell} entering={animate ? FadeIn.duration(200) : undefined} layout={animate ? layout : undefined}>
              <Pressable style={({ pressed }) => [styles.category, on && styles.categoryOn, pressed && PRESSED]} onPress={() => onPick(c.id)} accessibilityRole="radio" accessibilityLabel={itemLabel(c)} accessibilityState={{ selected: on }}>
                <CategoryIcon icon={c.icon} size={20} color={on ? t.colors.bg : t.colors.text} />
                <Text style={[styles.categoryName, on && styles.categoryNameOn]} numberOfLines={2}>{itemLabel(c)}</Text>
              </Pressable>
            </Animated.View>
          );
        })}
        {more !== null && (
          <Animated.View style={styles.cell} layout={animate ? layout : undefined}>
            <Pressable style={({ pressed }) => [styles.category, styles.moreTile, pressed && PRESSED]} onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={expanded ? 'Show fewer Categories' : `Show ${more} more Categories`}>
              {expanded ? <ChevronUp size={20} color={t.colors.muted} /> : <ChevronDown size={20} color={t.colors.muted} />}
              <Text style={[styles.categoryName, styles.muted]}>{expanded ? 'Less' : `More · ${more}`}</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
}

const makeStyles = (t: Theme) => {
  // A selected Account is a solid tile, like a selected Category: the other look's grey and red keep 4.5:1 on it.
  const inverse = THEMES[t.scheme === 'dark' ? 'light' : 'dark'].colors;
  return StyleSheet.create({
  close: { width: 44, height: 44, borderRadius: radii.pill, backgroundColor: t.colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: radii.pill, backgroundColor: t.colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  segmentItem: { flex: 1, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: t.colors.track },
  segmentText: { fontFamily: fonts.medium, fontSize: 14, color: t.colors.muted },
  segmentTextOn: { color: t.colors.text },
  amountBlock: { gap: 4, paddingHorizontal: 4, paddingTop: 10, paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.line },
  amountRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  peso: { fontFamily: fonts.medium, fontSize: 36, color: t.colors.faint, marginTop: 16 },
  amountInput: { flex: 1, padding: 0, lineHeight: 92 },
  rest: { gap: space.gap },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  cell: { width: '25%', padding: 3 },
  category: { height: 66, borderRadius: radii.small, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4, backgroundColor: t.colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  categoryOn: { backgroundColor: t.colors.text, borderColor: t.colors.text },
  moreTile: { backgroundColor: 'transparent', borderColor: t.colors.lineStrong },
  categoryName: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 13, color: t.colors.text, textAlign: 'center' },
  categoryNameOn: { color: t.colors.bg },
  muted: { color: t.colors.muted },
  account: { gap: 6, padding: 10, borderRadius: radii.small, backgroundColor: t.colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  accountOn: { backgroundColor: t.colors.text, borderColor: t.colors.text },
  onText: { color: t.colors.bg },
  onMuted: { color: inverse.muted },
  onDanger: { color: inverse.danger },
  accountName: { fontFamily: fonts.medium, fontSize: 13, color: t.colors.text },
  accountBalance: { fontFamily: fonts.mono, fontSize: 11, fontVariant: ['tabular-nums'], color: t.colors.muted },
  danger: { color: t.colors.danger },
  locked: { opacity: 0.5 },
  off: { opacity: 0.3 },
  dateNote: { padding: 0 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, paddingLeft: 16, paddingRight: 6 },
  dateControls: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chevron: { width: 44, height: 44, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  datePill: { minHeight: 32, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radii.pill, backgroundColor: t.colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  dateText: { fontFamily: fonts.medium, fontSize: 13, color: t.colors.text },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  noteInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: t.colors.text, paddingVertical: 12 },
  // box-none: the fade lets taps through to what scrolls behind it; only the pill catches them.
  saveBar: { pointerEvents: 'box-none', position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 48, paddingHorizontal: space.gutter, backgroundImage: `linear-gradient(180deg, ${t.colors.bg}00 0%, ${t.colors.bg}EB 55%, ${t.colors.bg} 100%)` },
  error: { marginBottom: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radii.small, overflow: 'hidden', backgroundColor: t.colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line, color: t.colors.danger },
  saveShadow: { borderRadius: radii.pill, boxShadow: t.shadow },
  });
};
