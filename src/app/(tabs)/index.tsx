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
import { getBackupStatus } from '../../db/backup';
import { monthSpending } from '../../db/budget';
import { type Category, listCategories } from '../../db/categories';
import { type CycleKind, loadDaily } from '../../db/daily';
import { type EntryRow, listEntries } from '../../db/entries';
import { type AccountTotals, currentBalance } from '../../rules/balance';
import { needsBackupNudge } from '../../rules/backup';
import { everythingElse, type MonthSpending, overLines } from '../../rules/budget';
import type { Daily } from '../../rules/daily';
import { dateStamp, monthOf, monthRange, today } from '../../rules/dates';
import { formatAmount } from '../../rules/money';
import { colors, fonts, heroBackground, radii, space, type } from '../../theme';

type Home = {
  date: string;
  nudge: boolean;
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
  const db = useSQLiteContext();
  const [home, setHome] = useState<Home | null>(null);

  // Reload on coming back into view, so every save, edit or delete shows here at once.
  useFocusEffect(
    useCallback(() => {
      const date = today();
      const month = monthOf(date);
      Promise.all([getBackupStatus(db), monthSpending(db, month), listCategories(db, 'expense'), listAccounts(db), listEntries(db, monthRange(month)), loadDaily(db, date)]).then(
        ([backup, spending, categories, accounts, entries, { daily, kind }]) =>
          setHome({
            date,
            nudge: !!backup && needsBackupNudge(backup, new Date()),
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
    <Screen header={{ crumb: 'KEPLER', right: <Text style={styles.date}>{dateStamp(home.date)}</Text> }}>
      {home.nudge && (
        <Tile onPress={() => router.push('/backup')} style={styles.stack} accessibilityHint="Opens Backup">
          <Label>Backup</Label>
          <Text style={type.body}>You have changes that aren’t in a Backup yet. Tap to back up now.</Text>
        </Tile>
      )}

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
            <ArrowUpRight size={12} color={colors.text} />
          </Pressable>
        </View>
        {home.entries.length === 0 ? (
          <Text style={[type.bodySmall, styles.empty]}>No Entries yet this month.</Text>
        ) : (
          home.entries.map((e) => <EntryItem key={e.id} entry={e} divider />)
        )}
      </Surface>
    </Screen>
  );
}

/** 01: today's number (or why there isn't one), then this month's budget line. Opens Budget, or the fix for setup / noPool. */
function Hero({ daily, kind, spending: { budget, spent } }: { daily: Daily; kind: CycleKind; spending: MonthSpending }) {
  const WORD = kind.toUpperCase();
  const open =
    daily.state === 'setup' ? { go: () => router.push('/daily'), hint: "Opens Today's number" }
    : daily.state === 'noPool' ? { go: () => router.push('/accounts'), hint: 'Opens Accounts' }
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
          <Text style={[type.heroAmount, styles.heroAmount, daily.left < 0 && styles.danger]} numberOfLines={1} adjustsFontSizeToFit>
            {daily.left < 0 ? `${formatAmount(-daily.left)} over today` : formatAmount(daily.left)}
          </Text>
          <Text style={type.bodySmall}>{`left of ${formatAmount(daily.today)} today`}</Text>
          <ProgressTrack fraction={daily.today === 0 ? 1 : daily.spent / daily.today} over={daily.left < 0} />
        </View>
      )}
      {(daily.state === 'due' || daily.state === 'late' || daily.state === 'empty') && (
        <View style={styles.trackBlock}>
          <Text style={[type.heroAmount, styles.heroAmount]} numberOfLines={1} adjustsFontSizeToFit>
            {formatAmount(daily.state === 'empty' ? 0 : daily.money)}
          </Text>
          <Text style={type.bodySmall}>{HERO_TEXT[daily.state](kind)}</Text>
        </View>
      )}
      {daily.state === 'setup' && <Text style={type.title}>{`When did your last ${kind} come? ›`}</Text>}
      {daily.state === 'noPool' && <Text style={type.title}>Pick which Accounts count ›</Text>}

      <View style={[styles.between, styles.monthLine]}>
        {budget === null ? (
          <Text style={styles.small}>No monthly budget ›</Text>
        ) : (
          <>
            <Text style={styles.small}>{`MONTH  ${formatAmount(spent)} / ${formatAmount(budget)}`}</Text>
            <Text style={[styles.small, spent > budget && styles.danger]}>{`${Math.round((spent / budget) * 100)}%`}</Text>
          </>
        )}
      </View>
    </Tile>
  );
}

/** 02: each line over its limit with a red dot, or the no-limits / all-on-track states. Opens Budget. */
function OverTile({ spending }: { spending: MonthSpending }) {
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
              <Text style={[styles.monoSmall, styles.danger]}>{formatAmount(l.over)} over</Text>
            </View>
          ))}
        </View>
      )}
      {lines > 0 && <Text style={styles.small}>{`${over.length} OF ${lines} LIMITS`}</Text>}
    </Tile>
  );
}

/** 03: the total and up to 4 active Accounts, then +N more. Opens Accounts; its COUNT opens the Count screen. */
function AccountsTile({ accounts }: { accounts: (Account & AccountTotals)[] }) {
  const total = accounts.reduce((sum, a) => sum + currentBalance(a), 0);
  const more = accounts.length - ACCOUNTS_SHOWN;
  return (
    <Tile grow onPress={() => router.push('/accounts')} style={styles.half} accessibilityHint="Opens Accounts">
      <View style={styles.between}>
        <Label index={3}>Accounts</Label>
        <ArrowUpRight size={14} color={colors.muted} />
      </View>
      <Text style={[styles.total, total < 0 && styles.danger]} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(total)}</Text>
      <View style={styles.accountList}>
        {accounts.slice(0, ACCOUNTS_SHOWN).map((a) => {
          const balance = currentBalance(a);
          return (
            <View key={a.id} style={styles.between}>
              <Text style={[styles.monoSmall, styles.muted, styles.accountName]} numberOfLines={1}>{a.name.toUpperCase()}</Text>
              <Text style={[styles.monoSmall, balance < 0 && styles.danger]}>{formatAmount(balance)}</Text>
            </View>
          );
        })}
        {more > 0 && <Text style={styles.small}>{`+${more} MORE`}</Text>}
      </View>
      {/* Its own Pressable takes the touch, so the Tile's "open Accounts" doesn't also fire. */}
      {accounts.length > 0 && (
        <Pressable onPress={() => router.push('/count')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Count cash" style={styles.count}>
          <Text style={styles.seeAllText}>COUNT</Text>
        </Pressable>
      )}
    </Tile>
  );
}

const styles = StyleSheet.create({
  date: { ...type.label, letterSpacing: 0.88 },
  stack: { gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  hero: { gap: 18, padding: space.heroPad, borderRadius: radii.hero, backgroundImage: heroBackground },
  heroAmount: { lineHeight: 64 },
  trackBlock: { gap: 10 },
  monthLine: { paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  small: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 0.8, color: colors.muted },
  monoSmall: { fontFamily: fonts.mono, fontSize: 12, fontVariant: ['tabular-nums'], color: colors.text },
  muted: { color: colors.muted },
  danger: { color: colors.danger },
  halves: { flexDirection: 'row', gap: space.gap },
  half: { gap: 12, minHeight: 150, justifyContent: 'space-between' },
  halfText: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: -0.5, color: colors.text, flexShrink: 1 },
  overList: { gap: 8 },
  overName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: colors.danger, boxShadow: '0 0 12px rgba(248,113,113,0.6)' },
  total: { fontFamily: fonts.semibold, fontSize: 24, letterSpacing: -1, color: colors.text },
  accountList: { gap: 3 },
  accountName: { flexShrink: 1 },
  quickRow: { flexDirection: 'row', gap: 6 },
  quick: { height: 84, padding: 4, borderRadius: radii.small, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center', gap: 8 },
  quickName: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: colors.muted, textAlign: 'center' },
  month: { paddingBottom: 4 },
  monthHead: { paddingBottom: 8 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.lineStrong },
  seeAllText: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 0.88, color: colors.text },
  empty: { paddingVertical: 12 },
});
