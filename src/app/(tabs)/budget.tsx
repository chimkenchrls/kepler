import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { MonthSwitcher } from '../../components/MonthSwitcher';
import { monthSpending, setMonthlyBudget } from '../../db/budget';
import type { MonthSpending } from '../../rules/budget';
import { monthLabel, monthOf, today } from '../../rules/dates';
import { formatAmount, parseAmount } from '../../rules/money';

export default function BudgetScreen() {
  const db = useSQLiteContext();
  const [currentMonth, setCurrentMonth] = useState(() => monthOf(today()));
  const [month, setMonth] = useState(currentMonth);
  const [spending, setSpending] = useState<MonthSpending | null>(null);
  const [editing, setEditing] = useState(false);
  const [amountText, setAmountText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => monthSpending(db, month).then(setSpending), [db, month]);

  // Reload on coming back into view (e.g. after logging an Entry) and on a month change.
  useFocusEffect(
    useCallback(() => {
      setCurrentMonth(monthOf(today()));
      load();
    }, [load]),
  );

  // Only the current month's budget can change: past months keep theirs, future ones can't be set ahead.
  const isCurrent = month === currentMonth;
  const budget = spending?.budget ?? null;
  const showForm = isCurrent && (budget === null || editing);

  async function save(amount: number | null) {
    try {
      await setMonthlyBudget(db, month, amount);
    } catch (e) {
      return setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
    }
    setEditing(false);
    setError(null);
    await load();
  }

  function submit() {
    const parsed = parseAmount(amountText);
    if (!parsed.ok) return setError(parsed.error);
    save(parsed.centavos);
  }

  function changeMonth(m: string) {
    setMonth(m);
    setEditing(false);
    setError(null);
  }

  return (
    <View style={styles.container}>
      <MonthSwitcher month={month} currentMonth={currentMonth} onChange={changeMonth} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {spending && budget !== null && !showForm && <BudgetLine budget={budget} spent={spending.spent} />}
        {spending && budget === null && !isCurrent && <Text style={styles.empty}>No Monthly budget in {monthLabel(month)}.</Text>}

        {spending && isCurrent && !showForm && (
          <Pressable
            onPress={() => {
              setAmountText(formatAmount(budget!).slice(1)); // drop the ₱; the rest parses back
              setEditing(true);
            }}
            accessibilityRole="button"
          >
            <Text style={styles.link}>Change the Monthly budget</Text>
          </Pressable>
        )}

        {spending && showForm && (
          <>
            <Text style={styles.heading}>{budget === null ? 'Set a monthly budget' : 'Change the Monthly budget'}</Text>
            <Text style={styles.hint}>From {monthLabel(month)} on. Earlier months keep theirs.</Text>
            <Text style={styles.label}>Amount (₱)</Text>
            <TextInput style={styles.input} value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="e.g. 10,000" />
            {error && <Text style={styles.error}>{error}</Text>}
            <Pressable style={styles.save} onPress={submit} accessibilityRole="button">
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
            {budget !== null && (
              <>
                <Pressable style={styles.remove} onPress={() => save(null)} accessibilityRole="button">
                  <Text style={styles.removeText}>Remove the Monthly budget</Text>
                </Pressable>
                <Pressable onPress={() => { setEditing(false); setError(null); }} accessibilityRole="button">
                  <Text style={styles.link}>Cancel</Text>
                </Pressable>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** "₱X of ₱Y", a progress bar, and "₱X left" or red "₱X over". Only two states. */
function BudgetLine({ budget, spent }: { budget: number; spent: number }) {
  const left = budget - spent;
  const over = left < 0;
  const percent = Math.min(spent / budget, 1) * 100;
  return (
    <View style={styles.line}>
      <Text style={styles.lineTitle}>Monthly budget</Text>
      <Text style={styles.ofText}>
        {formatAmount(spent)} of {formatAmount(budget)}
      </Text>
      <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }}>
        <View style={[styles.fill, { width: `${percent}%` }, over && styles.overFill]} />
      </View>
      <Text style={[styles.leftText, over && styles.over]}>{over ? `${formatAmount(-left)} over` : `${formatAmount(left)} left`}</Text>
    </View>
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
