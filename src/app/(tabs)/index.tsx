import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ArrowUpRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryIcon } from '../../components/CategoryIcon';
import { EntryItem } from '../../components/EntryItem';
import { Screen } from '../../components/Screen';
import { Label, ProgressTrack, Surface, Tag, Tile } from '../../components/ui';
import { type Account, listAccounts } from '../../db/accounts';
import { monthSpending } from '../../db/budget';
import { type Category, listCategories } from '../../db/categories';
import { type CycleKind, loadDaily } from '../../db/daily';
import { type EntryRow, listEntries } from '../../db/entries';
import { type AccountTotals, currentBalance } from '../../rules/balance';
import { everythingElse, type MonthSpending, overLines } from '../../rules/budget';
import type { Daily } from '../../rules/daily';
import { dateStamp, monthOf, monthRange, today } from '../../rules/dates';
import { fonts, radii, space, type Theme } from '../../theme';
import { useAmounts, usePrefs, useStyles, useTheme } from '../../prefs';

type Home = {
  date: string;
  spending: MonthSpending;
  daily: Daily;
  kind: CycleKind;
  quickLog: Category[];
  accounts: (Account & AccountTotals)[];
  entries: EntryRow[];
};

const ACCOUNTS_SHOWN = 4;

const HERO_TEXT = {
  due: (kind: CycleKind) => `Your ${kind} is due today. Log it when it comes.`,
  late: (kind: CycleKind) => `Your ${kind} is late. Go easy.`,
  empty: (kind: CycleKind) => `Nothing to spread until your ${kind}.`,
};

/** The bento: the key number first, then what's over, the Accounts, the fastest way to log, and this month. */
export default function HomeScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const { name } = usePrefs();
  const [home, setHome] = useState<Home | null>(null);

  // Reload on coming back into view, so every save, edit or delete shows here at once.
  useFocusEffect(
    useCallback(() => {
      const date = today();
      const month = monthOf(date);
      Promise.all([monthSpending(db, month), listCategories(db, 'expense'), listAccounts(db), listEntries(db, monthRange(month)), loadDaily(db, date)]).then(
        ([spending, categories, accounts, entries, { daily, kind }]) =>
          setHome({
            date,
            spending,
            daily,
            kind,
            quickLog: categories.filter((c) => !c.archived).slice(0, 5),
            accounts: accounts.filter((a) => !a.archived),
            entries: entries.slice(0, 5),
          }),
      );
    }, [db]),
  );

  if (!home) return null;
  const { spending } = home;

  return (
    <Screen header={{ title: 'Today', right: <Text style={styles.date}>{dateStamp(home.date)}</Text> }}>
      {name && <Text style={t.type.bodySmall}>{`Hi, ${name}`}</Text>}
      <Hero daily={home.daily} kind={home.kind} spending={spending} />

      <View style={styles.halves}>
        <OverTile spending={spending} />
        <AccountsTile accounts={home.accounts} />
      </View>

      <Surface style={styles.stack}>
        <View style={styles.between}>
          <Label index={4}>Quick log</Label>
          <Text style={styles.small}>TAP · TYPE · SAVE</Text>
        </View>
        <View style={styles.quickRow}>
          {home.quickLog.map((c) => (
            <Tile
              key={c.id}
              grow
              style={styles.quick}
              onPress={() => router.push({ pathname: '/entry', params: { categoryId: c.id } })}
              accessibilityLabel={c.name}
              accessibilityHint={`Logs a ${c.name} Expense`}
            >
              <CategoryIcon icon={c.icon} size={22} />
              <Text style={styles.quickName} numberOfLines={2}>{c.name}</Text>
            </Tile>
          ))}
        </View>
      </Surface>

      <Surface style={styles.month}>
        <View style={[styles.between, styles.monthHead]}>
          <Label index={5}>This month</Label>
          <Pressable onPress={() => router.navigate('/entries')} accessibilityRole="button" accessibilityLabel="See all Entries" hitSlop={12} style={styles.seeAll}>
            <Text style={styles.seeAllText}>SEE ALL</Text>
            <ArrowUpRight size={12} color={t.colors.text} />
          </Pressable>
        </View>
        {home.entries.length === 0 ? (
          <Text style={[t.type.bodySmall, styles.empty]}>No Entries yet this month.</Text>
        ) : (
          home.entries.map((e) => <EntryItem key={e.id} entry={e} divider />)
        )}
      </Surface>
    </Screen>
  );
}

/** 01: today's number (or why there isn't one), then this month's budget line. Opens Budget, or the fix for setup / noPool. */
function Hero({ daily, kind, spending: { budget, spent } }: { daily: Daily; kind: CycleKind; spending: MonthSpending }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount, label } = useAmounts();
  const WORD = kind.toUpperCase();
  const open =
    daily.state === 'setup' ? { go: () => router.navigate('/more/daily', { withAnchor: true }), hint: "Opens Today's number" }
    : daily.state === 'noPool' ? { go: () => router.navigate('/more/accounts', { withAnchor: true }), hint: 'Opens Accounts' }
    : { go: () => router.navigate('/budget'), hint: 'Opens Budget' };
  return (
    <Tile onPress={open.go} style={styles.hero} accessibilityHint={open.hint}>
      <View style={styles.between}>
        <Label index={1}>Today</Label>
        {daily.state === 'ok' && <Tag>{`${daily.daysLeft} DAY${daily.daysLeft === 1 ? '' : 'S'} TO ${WORD}`}</Tag>}
        {daily.state === 'due' && <Tag>{`${WORD} DUE TODAY`}</Tag>}
        {daily.state === 'late' && <Tag tone="danger">{`${WORD} LATE`}</Tag>}
      </View>

      {daily.state === 'ok' && (
        <View style={styles.trackBlock}>
          <Text style={[t.type.heroAmount, styles.heroAmount, daily.left < 0 && styles.danger]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={daily.left < 0 ? `${label(-daily.left)} over today` : label(daily.left)}>
            {daily.left < 0 ? `${amount(-daily.left)} over today` : amount(daily.left)}
          </Text>
          <Text style={t.type.bodySmall}>{`left of ${amount(daily.today)} today`}</Text>
          <ProgressTrack fraction={daily.today === 0 ? 1 : daily.spent / daily.today} over={daily.left < 0} />
        </View>
      )}
      {(daily.state === 'due' || daily.state === 'late' || daily.state === 'empty') && (
        <View style={styles.trackBlock}>
          <Text style={[t.type.heroAmount, styles.heroAmount]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label(daily.state === 'empty' ? 0 : daily.money)}>
            {amount(daily.state === 'empty' ? 0 : daily.money)}
          </Text>
          <Text style={t.type.bodySmall}>{HERO_TEXT[daily.state](kind)}</Text>
        </View>
      )}
      {daily.state === 'setup' && <Text style={t.type.title}>{`When did your last ${kind} come? ›`}</Text>}
      {daily.state === 'noPool' && <Text style={t.type.title}>Pick which Accounts count ›</Text>}

      <View style={[styles.between, styles.monthLine]}>
        {budget === null ? (
          <Text style={styles.small}>No monthly budget ›</Text>
        ) : (
          <>
            <Text style={styles.small}>{`MONTH  ${amount(spent)} / ${amount(budget)}`}</Text>
            <Text style={[styles.small, spent > budget && styles.danger]}>{`${Math.round((spent / budget) * 100)}%`}</Text>
          </>
        )}
      </View>
    </Tile>
  );
}

/** 02: each line over its limit with a red dot, or the no-limits / all-on-track states. Opens Budget. */
function OverTile({ spending }: { spending: MonthSpending }) {
  const styles = useStyles(makeStyles);
  const { amount } = useAmounts();
  const over = overLines(spending);
  const lines = spending.limits.length + (everythingElse(spending) ? 1 : 0);
  return (
    <Tile grow onPress={() => router.navigate('/budget')} style={styles.half} accessibilityHint="Opens Budget">
      <Label index={2}>Over</Label>
      {lines === 0 ? (
        <Text style={styles.halfText}>No limits set ›</Text>
      ) : over.length === 0 ? (
        <Text style={styles.halfText}>All limits on track</Text>
      ) : (
        <View style={styles.overList}>
          {over.map((l) => (
            <View key={l.name}>
              <View style={styles.overName}>
                <View style={styles.dot} />
                <Text style={styles.halfText} numberOfLines={1}>{l.name}</Text>
              </View>
              <Text style={[styles.monoSmall, styles.danger]}>{amount(l.over)} over</Text>
            </View>
          ))}
        </View>
      )}
      {lines > 0 && <Text style={styles.small}>{`${over.length} OF ${lines} LIMITS`}</Text>}
    </Tile>
  );
}

/** 03: the total and up to 4 active Accounts, then +N more. Opens Accounts. */
function AccountsTile({ accounts }: { accounts: (Account & AccountTotals)[] }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount, label } = useAmounts();
  const total = accounts.reduce((sum, a) => sum + currentBalance(a), 0);
  const more = accounts.length - ACCOUNTS_SHOWN;
  return (
    <Tile grow onPress={() => router.navigate('/more/accounts', { withAnchor: true })} style={styles.half} accessibilityHint="Opens Accounts">
      <View style={styles.between}>
        <Label index={3}>Accounts</Label>
        <ArrowUpRight size={14} color={t.colors.muted} />
      </View>
      <Text style={[styles.total, total < 0 && styles.danger]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label(total)}>{amount(total)}</Text>
      <View style={styles.accountList}>
        {accounts.slice(0, ACCOUNTS_SHOWN).map((a) => {
          const balance = currentBalance(a);
          return (
            <View key={a.id} style={styles.between}>
              <Text style={[styles.monoSmall, styles.muted, styles.accountName]} numberOfLines={1}>{a.name.toUpperCase()}</Text>
              <Text style={[styles.monoSmall, balance < 0 && styles.danger]}>{amount(balance)}</Text>
            </View>
          );
        })}
        {more > 0 && <Text style={styles.small}>{`+${more} MORE`}</Text>}
      </View>
    </Tile>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  date: { ...t.type.label, letterSpacing: 0.88 },
  stack: { gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  hero: { gap: 18, padding: space.heroPad, borderRadius: radii.hero, backgroundImage: t.heroBackground },
  heroAmount: { lineHeight: 64 },
  trackBlock: { gap: 10 },
  monthLine: { paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  small: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 0.8, color: t.colors.muted },
  monoSmall: { fontFamily: fonts.mono, fontSize: 12, fontVariant: ['tabular-nums'], color: t.colors.text },
  muted: { color: t.colors.muted },
  danger: { color: t.colors.danger },
  halves: { flexDirection: 'row', gap: space.gap },
  half: { gap: 12, minHeight: 150, justifyContent: 'space-between' },
  halfText: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: -0.5, color: t.colors.text, flexShrink: 1 },
  overList: { gap: 8 },
  overName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: t.colors.danger, boxShadow: '0 0 12px rgba(248,113,113,0.6)' },
  total: { fontFamily: fonts.semibold, fontSize: 24, letterSpacing: -1, color: t.colors.text },
  accountList: { gap: 3 },
  accountName: { flexShrink: 1 },
  quickRow: { flexDirection: 'row', gap: 6 },
  quick: { height: 84, padding: 4, borderRadius: radii.small, backgroundColor: t.colors.raised, alignItems: 'center', justifyContent: 'center', gap: 8 },
  quickName: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: t.colors.muted, textAlign: 'center' },
  month: { paddingBottom: 4 },
  monthHead: { paddingBottom: 8 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  seeAllText: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 0.88, color: t.colors.text },
  empty: { paddingVertical: 12 },
});
