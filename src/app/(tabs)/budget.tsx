import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useTabBarSpace } from '../../components/TabBar';
import { Chip, Chips } from '../../components/Chip';
import { MonthSwitcher } from '../../components/MonthSwitcher';
import { monthSpending, setCategoryLimit, setMonthlyBudget } from '../../db/budget';
import { type Category, listCategories } from '../../db/categories';
import { budgetRefusal, everythingElse, limitRefusal, type MonthSpending } from '../../rules/budget';
import { monthLabel, monthOf, today } from '../../rules/dates';
import { formatAmount, parseAmount } from '../../rules/money';

/** Which form is open: the Monthly budget's, or a Category limit's (adding one, or changing an existing one). */
type Form = { kind: 'budget' } | { kind: 'limit'; categoryId: string | null; adding: boolean } | null;

const amountText = (centavos: number) => formatAmount(centavos).slice(1); // drop the ₱; the rest parses back

export default function BudgetScreen() {
  const db = useSQLiteContext();
  const tabSpace = useTabBarSpace();
  const [currentMonth, setCurrentMonth] = useState(() => monthOf(today()));
  const [month, setMonth] = useState(currentMonth);
  const [spending, setSpending] = useState<MonthSpending | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<Form>(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [s, c] = await Promise.all([monthSpending(db, month), listCategories(db, 'expense')]);
    setSpending(s);
    setCategories(c);
  }, [db, month]);

  // Reload on coming back into view (e.g. after logging an Entry) and on a month change.
  useFocusEffect(
    useCallback(() => {
      setCurrentMonth(monthOf(today()));
      load();
    }, [load]),
  );

  // Only the current month's budget and limits can change: past months keep theirs, future ones can't be set ahead.
  const isCurrent = month === currentMonth;
  const budget = spending?.budget ?? null;
  const limits = spending?.limits ?? [];
  const rest = spending && everythingElse(spending);
  const openForm: Form = isCurrent && budget === null ? { kind: 'budget' } : form;
  const unlimited = categories.filter((c) => !c.archived && !limits.some((l) => l.categoryId === c.id));

  function open(next: Form, centavos: number | null) {
    setForm(next);
    setAmount(centavos === null ? '' : amountText(centavos));
    setError(null);
  }

  async function save(write: () => Promise<void>) {
    try {
      await write();
    } catch (e) {
      return setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
    open(null, null);
    await load();
  }

  function submit() {
    const parsed = parseAmount(amount);
    if (!parsed.ok) return setError(parsed.error);
    if (openForm?.kind === 'budget') {
      const refusal = budgetRefusal(parsed.centavos, limits);
      if (refusal) return setError(refusal);
      return save(() => setMonthlyBudget(db, month, parsed.centavos));
    }
    const categoryId = openForm?.kind === 'limit' ? openForm.categoryId : null;
    if (!categoryId) return setError('Pick a Category.');
    const refusal = limitRefusal(budget!, limits, categoryId, parsed.centavos);
    if (refusal) return setError(refusal);
    save(() => setCategoryLimit(db, month, categoryId, parsed.centavos));
  }

  function removeBudget() {
    if (limits.length === 0) return save(() => setMonthlyBudget(db, month, null));
    Alert.alert('Remove the Monthly budget?', 'Your Category limits are removed too, from this month on.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => save(() => setMonthlyBudget(db, month, null)) },
    ]);
  }

  function changeMonth(m: string) {
    setMonth(m);
    open(null, null);
  }

  const editingLimit = openForm?.kind === 'limit' && !openForm.adding ? limits.find((l) => l.categoryId === openForm.categoryId) : undefined;

  return (
    <View style={styles.container}>
      <MonthSwitcher month={month} currentMonth={currentMonth} onChange={changeMonth} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: tabSpace }]} keyboardShouldPersistTaps="handled">
        {spending && budget === null && !isCurrent && <Text style={styles.empty}>No Monthly budget in {monthLabel(month)}.</Text>}

        {spending && budget !== null && !openForm && (
          <>
            <BudgetLine title="Monthly budget" limit={budget} spent={spending.spent} />
            {limits.map((l) => (
              <BudgetLine
                key={l.categoryId}
                title={l.name}
                limit={l.limit}
                spent={l.spent}
                onPress={isCurrent ? () => open({ kind: 'limit', categoryId: l.categoryId, adding: false }, l.limit) : undefined}
              />
            ))}
            {rest && <BudgetLine title="Everything else" limit={rest.limit} spent={rest.spent} />}
            {isCurrent && (
              <>
                <Pressable onPress={() => open({ kind: 'budget' }, budget)} accessibilityRole="button">
                  <Text style={styles.link}>Change the Monthly budget</Text>
                </Pressable>
                {unlimited.length > 0 && (
                  <Pressable onPress={() => open({ kind: 'limit', categoryId: null, adding: true }, null)} accessibilityRole="button">
                    <Text style={styles.link}>+ Add a Category limit</Text>
                  </Pressable>
                )}
              </>
            )}
          </>
        )}

        {spending && openForm && (
          <>
            {openForm.kind === 'budget' ? (
              <Text style={styles.heading}>{budget === null ? 'Set a monthly budget' : 'Change the Monthly budget'}</Text>
            ) : (
              <Text style={styles.heading}>{editingLimit ? `Change the ${editingLimit.name} limit` : 'Add a Category limit'}</Text>
            )}
            <Text style={styles.hint}>From {monthLabel(month)} on. Earlier months keep theirs.</Text>
            {openForm.kind === 'limit' && openForm.adding && (
              <>
                <Text style={styles.label}>Category</Text>
                <Chips>
                  {unlimited.map((c) => (
                    <Chip key={c.id} label={c.name} selected={openForm.categoryId === c.id} onPress={() => setForm({ ...openForm, categoryId: c.id })} />
                  ))}
                </Chips>
              </>
            )}
            <Text style={styles.label}>Amount (₱)</Text>
            <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="e.g. 10,000" />
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable style={styles.save} onPress={submit} accessibilityRole="button">
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
            {openForm.kind === 'budget' && budget !== null && (
              <Pressable style={styles.remove} onPress={removeBudget} accessibilityRole="button">
                <Text style={styles.removeText}>Remove the Monthly budget</Text>
              </Pressable>
            )}
            {editingLimit && (
              <Pressable style={styles.remove} onPress={() => save(() => setCategoryLimit(db, month, editingLimit.categoryId, null))} accessibilityRole="button">
                <Text style={styles.removeText}>Remove the {editingLimit.name} limit</Text>
              </Pressable>
            )}
            {budget !== null && (
              <Pressable onPress={() => open(null, null)} accessibilityRole="button">
                <Text style={styles.link}>Cancel</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** A title, "₱X of ₱Y", a progress bar, and "₱X left" or red "₱X over". Only two states. Tappable when it can be changed. */
function BudgetLine({ title, limit, spent, onPress }: { title: string; limit: number; spent: number; onPress?: () => void }) {
  const left = limit - spent;
  const over = left < 0;
  const percent = Math.min(spent / Math.max(limit, 1), 1) * 100; // a ₱0 Everything else is empty, or full once anything is spent
  return (
    <Pressable style={styles.line} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityHint={onPress ? `Change ${title}` : undefined}>
      <Text style={styles.lineTitle}>{title}</Text>
      <Text style={styles.ofText}>
        {formatAmount(spent)} of {formatAmount(limit)}
      </Text>
      <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }}>
        <View style={[styles.fill, { width: `${percent}%` }, over && styles.overFill]} />
      </View>
      <Text style={[styles.leftText, over && styles.over]}>{over ? `${formatAmount(-left)} over` : `${formatAmount(left)} left`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { padding: 16, gap: 8 },
  empty: { textAlign: 'center', paddingTop: 48, opacity: 0.6 },
  line: { gap: 6, paddingVertical: 8 },
  lineTitle: { fontSize: 14, fontWeight: '600', opacity: 0.6 },
  ofText: { fontSize: 20, fontWeight: '600' },
  track: { height: 10, borderRadius: 5, backgroundColor: '#e0e0e0', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#1565c0' },
  overFill: { backgroundColor: '#c62828' },
  leftText: { fontSize: 16 },
  over: { color: '#c62828', fontWeight: '600' },
  heading: { fontSize: 18, fontWeight: '600', marginTop: 8 },
  hint: { fontSize: 13, opacity: 0.6 },
  label: { fontSize: 14, marginTop: 8 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 8, padding: 12, fontSize: 16 },
  error: { color: '#c62828', marginTop: 8 },
  save: { marginTop: 16, backgroundColor: '#1565c0', borderRadius: 8, padding: 14, alignItems: 'center' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  remove: { borderWidth: 1, borderColor: '#c62828', borderRadius: 8, padding: 14, alignItems: 'center' },
  removeText: { color: '#c62828', fontSize: 16, fontWeight: '600' },
  link: { fontSize: 16, color: '#1565c0', paddingVertical: 12 },
});
