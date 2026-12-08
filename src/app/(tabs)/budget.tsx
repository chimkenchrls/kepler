import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Chip, Chips } from '../../components/Chip';
import { MonthSwitcher } from '../../components/MonthSwitcher';
import { Screen } from '../../components/Screen';
import { Loading, useLoaded } from '../../components/Spinner';
import { Input, Label, Pill, ProgressTrack, Surface, Tag, Tile } from '../../components/ui';
import { monthSpending, setCategoryLimit, setMonthlyBudget } from '../../db/budget';
import { type Category, listCategories } from '../../db/categories';
import { loadSpending } from '../../db/spending';
import { budgetRefusal, everythingElse, lineFill, limitRefusal, type MonthSpending, splitBar } from '../../rules/budget';
import { monthLabel, monthName, monthOf, today } from '../../rules/dates';
import { formatAmount, parseAmount } from '../../rules/money';
import { type SpendingLine, topShares, whereItWent } from '../../rules/spending';
import { useReload } from '../../useReload';
import { useSingleFlight } from '../../useSingleFlight';
import { fonts, radii, space, type Theme } from '../../theme';
import { useAmounts, useStyles, useTheme } from '../../prefs';

/** Which form is open: the Monthly budget's, or a Category limit's (adding one, or changing an existing one). */
type Form = { kind: 'budget' } | { kind: 'limit'; categoryId: string | null; adding: boolean } | null;

const amountText = (centavos: number) => formatAmount(centavos).slice(1); // drop the ₱; the rest parses back

export default function BudgetScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { text } = useAmounts();
  const db = useSQLiteContext();
  const [currentMonth, setCurrentMonth] = useState(() => monthOf(today()));
  const [month, setMonth] = useState(currentMonth);
  const [loadedSpending, setSpending] = useState<MonthSpending | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [lines, setLines] = useState<SpendingLine[]>([]);
  const [form, setForm] = useState<Form>(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (live: () => boolean = () => true) => {
    const [s, c, w] = await Promise.all([monthSpending(db, month), listCategories(db, 'expense'), loadSpending(db, month)]);
    if (!live()) return; // a slower, older month's load must not land after a newer one
    setSpending(s);
    setCategories(c);
    setLines(whereItWent(w.entries, w.fees).lines);
  }, [db, month]);

  // Reload on coming back into view (e.g. after logging an Entry) and on a month change.
  useReload(
    useCallback(() => {
      let live = true;
      setCurrentMonth(monthOf(today()));
      load(() => live);
      return () => {
        live = false;
      };
    }, [load]),
  );

  const spending = useLoaded(loadedSpending !== null) ? loadedSpending : null;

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

  const run = useSingleFlight();

  const save = (write: () => Promise<void>) =>
    run(async () => {
      try {
        await write();
      } catch (e) {
        setError(`Couldn't save: ${e instanceof Error ? e.message : String(e)}`);
        return false;
      }
      open(null, null);
      await load();
    });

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
    <Screen header={{ title: monthName(month), right: <MonthSwitcher month={month} currentMonth={currentMonth} onChange={changeMonth} /> }}>
      {!spending && <Loading />}
      {spending && budget === null && !isCurrent && (
        <Surface>
          <Text style={t.type.bodySmall}>No Monthly budget in {monthLabel(month)}.</Text>
        </Surface>
      )}
      {spending && budget === null && !isCurrent && <WhereItWentTile lines={lines} month={month} />}

      {spending && budget !== null && !openForm && (
        <>
          <Hero spending={spending} budget={budget} />
          <WhereItWentTile lines={lines} month={month} />
          {limits.map((l) => (
            <LimitTile
              key={l.categoryId}
              name={l.name}
              line={l}
              onPress={isCurrent ? () => open({ kind: 'limit', categoryId: l.categoryId, adding: false }, l.limit) : undefined}
            />
          ))}
          {rest && <LimitTile name="Everything else" line={rest} />}
          {isCurrent && (
            <View style={styles.row}>
              <Pill label="Change budget" variant="outline" grow onPress={() => open({ kind: 'budget' }, budget)} />
              {unlimited.length > 0 && <Pill label="Add limit" arrow grow onPress={() => open({ kind: 'limit', categoryId: null, adding: true }, null)} />}
            </View>
          )}
        </>
      )}

      {spending && openForm && (
        <>
          <Surface style={styles.form}>
            <Text style={styles.heading} accessibilityRole="header">
              {openForm.kind === 'budget'
                ? budget === null ? 'Set a monthly budget' : 'Change the Monthly budget'
                : editingLimit ? `Change the ${editingLimit.name} limit` : 'Add a Category limit'}
            </Text>
            <Text style={t.type.bodySmall}>From {monthLabel(month)} on. Earlier months keep theirs.</Text>
            {openForm.kind === 'limit' && openForm.adding && (
              <View style={styles.field}>
                <Label>Category</Label>
                <Chips>
                  {unlimited.map((c) => (
                    <Chip key={c.id} label={c.name} selected={openForm.categoryId === c.id} onPress={() => setForm({ ...openForm, categoryId: c.id })} />
                  ))}
                </Chips>
              </View>
            )}
            <View style={styles.field}>
              <Label>Amount (₱)</Label>
              <Input value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="e.g. 10,000" accessibilityLabel="Amount in pesos" />
            </View>
            {error && <Text style={[t.type.body, styles.danger]}>{text(error)}</Text>}
          </Surface>
          <View style={styles.row}>
            {budget !== null && <Pill label="Cancel" variant="outline" grow onPress={() => open(null, null)} />}
            <Pill label="Save" arrow grow onPress={submit} />
          </View>
          {openForm.kind === 'budget' && budget === null && <WhereItWentTile lines={lines} month={month} />}
          {openForm.kind === 'budget' && budget !== null && <Pill label="Remove the Monthly budget" variant="outline" onPress={removeBudget} />}
          {editingLimit && (
            <Pill label={`Remove the ${editingLimit.name} limit`} variant="outline" onPress={() => save(() => setCategoryLimit(db, month, editingLimit.categoryId, null))} />
          )}
        </>
      )}
    </Screen>
  );
}

/** 01: what's left (or red over), the split bar of every limit plus Everything else, then budget, spent and % used. */
function Hero({ spending, budget }: { spending: MonthSpending; budget: number }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount, label } = useAmounts();
  const left = budget - spending.spent;
  const over = left < 0;
  const bar = splitBar(spending);
  return (
      <Surface style={styles.hero}>
        <Label>Monthly budget</Label>
        <View style={styles.amountRow}>
          <Text style={[t.type.budgetAmount, styles.heroAmount, over && styles.danger]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label(Math.abs(left))}>
            {amount(Math.abs(left))}
          </Text>
          <Text style={[t.type.bodySmall, over && styles.danger]}>{over ? 'over' : 'left'}</Text>
        </View>
        <View
          style={styles.bar}
          accessible
          accessibilityLabel={bar.map((s) => `${s.name} ${Math.round(s.fill * 100)}% used${s.over ? ', over' : ''}`).join('. ')}
        >
          {/* A ₱0 Everything else has no width; leaving it out avoids a double gap. */}
          {bar.filter((s) => s.share > 0).map((s) => (
            <View key={s.name} style={[styles.segment, { flex: s.share }]}>
              <View style={[styles.segmentFill, { width: `${s.fill * 100}%` }, s.over && styles.fillOver]} />
            </View>
          ))}
        </View>
        <View style={styles.stats}>
          <Stat label="BUDGET" value={amount(budget)} />
          <Stat label="SPENT" value={amount(spending.spent)} divider />
          <Stat label="USED" value={`${Math.round((spending.spent / budget) * 100)}%`} divider />
        </View>
      </Surface>
  );
}

/** The month's top shares by Category; opens Where it went. Nothing when the month has no spending. */
function WhereItWentTile({ lines, month }: { lines: SpendingLine[]; month: string }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  if (lines.length === 0) return null;
  const shares = topShares(lines);
  return (
    <Tile onPress={() => router.push({ pathname: '/spending', params: { month } })} style={styles.whereTile} accessibilityLabel={`Where it went: ${shares}`} accessibilityHint="Shows spending by Category">
      <View style={styles.grow}>
        <Label>Where it went</Label>
        <Text style={t.type.bodySmall}>{shares}</Text>
      </View>
      <ChevronRight size={16} color={t.colors.muted} />
    </Tile>
  );
}

function Stat({ label, value, divider = false }: { label: string; value: string; divider?: boolean }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={[styles.stat, divider && styles.statDivider]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={t.type.mono} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

/** A limit (or Everything else): name, `₱X LEFT` or red `₱X OVER`, a track and spent / limit. Tappable when it can be changed. */
function LimitTile({ name, line, onPress }: { name: string; line: { limit: number; spent: number }; onPress?: () => void }) {
  const styles = useStyles(makeStyles);
  const { amount } = useAmounts();
  const over = line.spent > line.limit;
  const content = (
    <>
      <View style={styles.tileTop}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Tag tone={over ? 'danger' : 'muted'}>{over ? `${amount(line.spent - line.limit)} OVER` : `${amount(line.limit - line.spent)} LEFT`}</Tag>
      </View>
      <View style={styles.tileBottom}>
        <View style={styles.grow}>
          <ProgressTrack fraction={lineFill(line)} over={over} height={4} />
        </View>
        <Text style={styles.monoSmall}>{amount(line.spent)} / {amount(line.limit)}</Text>
      </View>
    </>
  );
  return onPress ? (
    <Tile onPress={onPress} style={styles.tile} accessibilityHint={`Change the ${name} limit`}>
      {content}
    </Tile>
  ) : (
    <Surface style={styles.tile}>{content}</Surface>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', gap: space.gap },
  grow: { flex: 1 },
  danger: { color: t.colors.danger },
  hero: { gap: 16, padding: space.heroPad, borderRadius: radii.hero, backgroundImage: t.heroBackground },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  heroAmount: { lineHeight: 56, flexShrink: 1 },
  bar: { flexDirection: 'row', gap: 3, height: 10 },
  segment: { backgroundColor: t.colors.track, borderRadius: radii.pill, overflow: 'hidden' },
  segmentFill: { height: '100%', backgroundColor: t.colors.text, borderRadius: radii.pill },
  fillOver: { backgroundColor: t.colors.danger },
  stats: { flexDirection: 'row', paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  stat: { flex: 1, gap: 4 },
  statDivider: { paddingLeft: 12, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: t.colors.line },
  statLabel: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 0.88, color: t.colors.muted },
  tile: { gap: 10, paddingVertical: 14 },
  whereTile: { flexDirection: 'row', alignItems: 'center', gap: space.gap },
  tileTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tileBottom: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  monoSmall: { fontFamily: fonts.mono, fontSize: 11, fontVariant: ['tabular-nums'], color: t.colors.muted },
  name: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, letterSpacing: -0.3, color: t.colors.text },
  form: { gap: 14 },
  heading: { fontFamily: fonts.semibold, fontSize: 20, letterSpacing: -0.5, color: t.colors.text },
  field: { gap: 8 },
});
