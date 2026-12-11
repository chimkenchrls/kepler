import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useContext, useRef, useState } from 'react';
import { Alert, Pressable, type ScrollViewInstance, type StyleProp, StyleSheet, Text, type TextStyle, View } from 'react-native';

import { CategoryIcon } from '../../components/CategoryIcon';
import { Celebration } from '../../components/Celebration';
import { EntryItem } from '../../components/EntryItem';
import { useCovered } from '../../components/LockGate';
import { OrbiCard } from '../../components/OrbiCard';
import { Screen } from '../../components/Screen';
import { Loading, useLoaded } from '../../components/Spinner';
import { StreakCard } from '../../components/StreakCard';
import { TabBarContext } from '../../components/TabBar';
import { tourTarget } from '../../components/Tour';
import { Label, ProgressTrack, Surface, Tag, Tile, PRESSED } from '../../components/ui';
import { type Account, listAccounts } from '../../db/accounts';
import { monthSpending } from '../../db/budget';
import { type Category, listCategories } from '../../db/categories';
import { type CycleKind, loadDaily } from '../../db/daily';
import { type EntryRow, listEntries } from '../../db/entries';
import { getSetting, setSetting } from '../../db/settings';
import { joinNews, loadStreak, type News, spendNothing, type StreakState, takeNews } from '../../db/streak';
import { type AccountTotals, currentBalance } from '../../rules/balance';
import { everythingElse, lineFill, type MonthSpending, overLines } from '../../rules/budget';
import type { Daily } from '../../rules/daily';
import { dateStamp, greeting, monthOf, monthRange, today } from '../../rules/dates';
import { fonts, radii, space, type Theme } from '../../theme';
import { useAmounts, usePrefs, useStyles, useTheme } from '../../prefs';
import { useReload } from '../../useReload';

type Home = {
  date: string;
  spending: MonthSpending;
  daily: Daily;
  kind: CycleKind;
  quickLog: Category[];
  accounts: (Account & AccountTotals)[];
  entries: EntryRow[];
  streak: StreakState;
  tourDue: boolean;
};

const ACCOUNTS_SHOWN = 4;

// In these states the big number is all the money in counted Accounts, not today's amount, so the hero says so.
const HERO_TEXT = {
  due: (kind: CycleKind) => `Your ${kind} is due today. Log it when it comes to see what's safe to spend.`,
  late: (kind: CycleKind) => `Your ${kind} is late. Log it when it comes to see what's safe to spend.`,
  // Money can still be there: what came in today isn't split until tomorrow.
  empty: (kind: CycleKind, money: number) => money > 0 ? 'This came in today, so it counts in Safe to spend from tomorrow.' : `Nothing left to split into days until your ${kind}.`,
};

/** The bento: the key number first, then what's over, the Accounts, the fastest way to log, and this month. */
export default function HomeScreen() {
  const db = useSQLiteContext();
  const { name, setOutfit } = usePrefs();
  const [home, setHome] = useState<Home | null>(null);
  const [news, setNews] = useState<News | null>(null); // the streak's, until it has been shown
  const shown = useLoaded(home !== null);

  // Reload on coming back into view, so every save, edit or delete shows here at once, and on reopening Kepler: it may be a new day.
  const reload = useCallback(() => {
    const date = today();
    const month = monthOf(date);
    Promise.all([monthSpending(db, month), listCategories(db, 'expense'), listAccounts(db), listEntries(db, monthRange(month)), loadDaily(db, date), loadStreak(db, date), getSetting(db, 'tour')]).then(
      ([spending, categories, accounts, entries, { daily, kind }, streak, tour]) => {
        setHome({
          date,
          spending,
          daily,
          kind,
          quickLog: categories.filter((c) => !c.archived).slice(0, 5),
          accounts: accounts.filter((a) => !a.archived),
          entries: entries.slice(0, 5),
          streak,
          tourDue: tour === 'due',
        });
        takeNews(db, date).then((fresh) => {
          if (!fresh) return;
          setNews((old) => joinNews(old, fresh));
          if (fresh.wear) return setOutfit(fresh.wear);
        }).catch(() => {}); // no celebration now; Home is already up
      },
    );
  }, [db, setOutfit]);
  useReload(reload);

  async function spentNothing() {
    try {
      await spendNothing(db, today());
    } catch (e) {
      return Alert.alert("Couldn't save", e instanceof Error ? e.message : String(e));
    }
    performAndroidHapticsAsync(AndroidHaptics.Confirm).catch(() => {}); // the buzz a saved Entry gives
    reload();
  }

  // Orbi's tour, once the tiles are up. Marked done before it starts, so a crash in it can't bring it back.
  const { touring, setTouring } = useContext(TabBarContext);
  const scroll = useRef<ScrollViewInstance>(null);
  const tourDue = shown && home?.tourDue;
  useFocusEffect(
    useCallback(() => {
      if (!tourDue) return;
      let focused = true;
      setSetting(db, 'tour', 'done').then(() => {
        if (!focused) return;
        setHome((h) => h && { ...h, tourDue: false });
        scroll.current?.scrollTo({ y: 0, animated: false });
        setTouring(true);
      }).catch(() => {}); // no tour now; still due the next time Home comes into view
      return () => {
        focused = false;
      };
    }, [db, tourDue, setTouring]),
  );
  // Leaving Home (say, by tapping a notification) ends it, so it never waits under another screen.
  useFocusEffect(useCallback(() => () => setTouring(false), [setTouring]));

  const focused = useIsFocused();
  const covered = useCovered();
  const endNews = useCallback(() => setNews(null), []);

  // The greeting is the title (the hero already says TODAY). It draws at once; the tiles join it when the data is in,
  // so the screen never flashes blank.
  return (
    <>
      <Screen header={{ title: greeting(name ?? ''), kicker: dateStamp(home?.date ?? today()) }} scrollRef={scroll} orbiRef={tourTarget('orbi')}>
        {home && shown ? <HomeTiles home={home} onSpentNothing={spentNothing} /> : <Loading />}
      </Screen>
      {news && <Celebration news={news} visible={focused && shown && !tourDue && !touring && !covered} onDone={endNews} />}
    </>
  );
}

function HomeTiles({ home, onSpentNothing }: { home: Home; onSpentNothing: () => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { spending } = home;
  return (
    <>
      <View ref={tourTarget('number')} collapsable={false}>
        <Hero daily={home.daily} kind={home.kind} spending={spending} />
      </View>

      <OrbiCard />

      <StreakCard streak={home.streak} onSpentNothing={onSpentNothing} />

      <View style={styles.halves}>
        <OverTile spending={spending} />
        <AccountsTile accounts={home.accounts} />
      </View>

      <Surface style={styles.stack}>
        <Label>Quick log</Label>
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
        <View style={styles.between}>
          <Label>This month</Label>
          <Pressable onPress={() => router.navigate('/entries')} accessibilityRole="button" accessibilityLabel="See all Entries" hitSlop={12} style={({ pressed }) => [styles.seeAll, pressed && PRESSED]}>
            <Text style={styles.seeAllText}>SEE ALL</Text>
            <ChevronRight size={14} color={t.colors.text} />
          </Pressable>
        </View>
        {home.entries.length === 0 ? (
          <Text style={[t.type.bodySmall, styles.empty]}>Nothing logged yet. Tap a Quick log tile or + to add your first.</Text>
        ) : (
          home.entries.map((e) => <EntryItem key={e.id} entry={e} divider />)
        )}
      </Surface>
    </>
  );
}

/** Words that lead somewhere, with a chevron after them. */
function GoText({ style, size, children }: { style: StyleProp<TextStyle>; size: number; children: string }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.go}>
      <Text style={[style, styles.goText]}>{children}</Text>
      <ChevronRight size={size} color={t.colors.muted} />
    </View>
  );
}

/** Safe to spend today (or why it isn't known), then this month's budget line. Opens Budget, or the fix for setup / noPool. */
function Hero({ daily, kind, spending: { budget, spent } }: { daily: Daily; kind: CycleKind; spending: MonthSpending }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount, label } = useAmounts();
  const WORD = kind.toUpperCase();
  const open =
    daily.state === 'setup' ? { go: () => router.navigate('/settings/daily', { withAnchor: true }), hint: 'Opens Safe to spend' }
    : daily.state === 'noPool' ? { go: () => router.navigate('/accounts'), hint: 'Opens Accounts' }
    : { go: () => router.navigate('/budget'), hint: 'Opens Budget' };
  return (
    <Tile onPress={open.go} style={styles.hero} accessibilityHint={open.hint}>
      <View style={styles.between}>
        {/* Due, late and empty show all the money, which isn't all safe to spend. */}
        <Label>{daily.state === 'due' || daily.state === 'late' || daily.state === 'empty' ? 'Your money' : 'Safe to spend'}</Label>
        {daily.state === 'ok' && <Tag>{`${daily.daysLeft} DAY${daily.daysLeft === 1 ? '' : 'S'} TO ${WORD}`}</Tag>}
        {daily.state === 'due' && <Tag>{`${WORD} DUE TODAY`}</Tag>}
        {daily.state === 'late' && <Tag>{`${WORD} LATE`}</Tag>}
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
          <Text style={[t.type.heroAmount, styles.heroAmount, daily.money < 0 && styles.danger]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label(daily.money)}>
            {amount(daily.money)}
          </Text>
          <Text style={t.type.bodySmall}>in your Spending Accounts</Text>
          <Text style={t.type.bodySmall}>{HERO_TEXT[daily.state](kind, daily.money)}</Text>
        </View>
      )}
      {daily.state === 'setup' && <GoText style={t.type.title} size={28}>{`When did your last ${kind} come?`}</GoText>}
      {daily.state === 'noPool' && <GoText style={t.type.title} size={28}>Pick which Accounts count</GoText>}

      <View style={[styles.between, styles.monthLine]}>
        {budget === null ? (
          <GoText style={styles.small} size={14}>No monthly budget</GoText>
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

/** The limits: each line over its limit with a red dot, every line's % used when none is over, or no limits. Opens Budget. */
function OverTile({ spending }: { spending: MonthSpending }) {
  const styles = useStyles(makeStyles);
  const { amount } = useAmounts();
  const over = overLines(spending);
  const rest = everythingElse(spending);
  const all = [...spending.limits, ...(rest ? [{ name: 'Everything else', ...rest }] : [])];
  const lines = all.length;
  return (
    <Tile grow onPress={() => router.navigate('/budget')} style={styles.half} accessibilityHint="Opens Budget">
      <Label>Limits</Label>
      {lines === 0 ? (
        <GoText style={styles.halfText} size={18}>No limits set</GoText>
      ) : over.length === 0 ? (
        <>
          <Text style={styles.halfText}>{lines === 1 ? 'On track' : `All ${lines} on track`}</Text>
          <View style={styles.accountList}>
            {all.slice(0, ACCOUNTS_SHOWN).map((l) => (
              <View key={l.name} style={styles.between}>
                <Text style={[styles.monoSmall, styles.muted, styles.accountName]} numberOfLines={1}>{l.name.toUpperCase()}</Text>
                <Text style={styles.monoSmall}>{`${Math.round(lineFill(l) * 100)}%`}</Text>
              </View>
            ))}
            {all.length > ACCOUNTS_SHOWN && <Text style={styles.small}>{`+${all.length - ACCOUNTS_SHOWN} MORE`}</Text>}
          </View>
        </>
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
      {over.length > 0 && <Text style={styles.small}>{`${over.length} OF ${lines} OVER`}</Text>}
    </Tile>
  );
}

/** The total and up to 4 active Accounts, then +N more. Opens Accounts. */
function AccountsTile({ accounts }: { accounts: (Account & AccountTotals)[] }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { amount, label } = useAmounts();
  const total = accounts.reduce((sum, a) => sum + currentBalance(a), 0);
  const more = accounts.length - ACCOUNTS_SHOWN;
  return (
    <Tile grow onPress={() => router.navigate('/accounts')} style={styles.half} accessibilityHint="Opens Accounts">
      <View style={styles.between}>
        <Label>Accounts</Label>
        <ChevronRight size={16} color={t.colors.muted} />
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
  stack: { gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  hero: { gap: 18, padding: space.heroPad, borderRadius: radii.hero, backgroundImage: t.heroBackground },
  heroAmount: { lineHeight: 64 },
  trackBlock: { gap: 10 },
  monthLine: { paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  small: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 0.88, color: t.colors.muted },
  go: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  goText: { flexShrink: 1 },
  monoSmall: { fontFamily: fonts.mono, fontSize: 12, fontVariant: ['tabular-nums'], color: t.colors.text },
  muted: { color: t.colors.muted },
  danger: { color: t.colors.danger },
  halves: { flexDirection: 'row', gap: space.gap },
  half: { gap: 12, minHeight: 150, justifyContent: 'space-between' },
  halfText: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: -0.5, color: t.colors.text, flexShrink: 1 },
  overList: { gap: 8 },
  overName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: t.colors.danger, boxShadow: `0 0 12px ${t.colors.danger}99` },
  total: { fontFamily: fonts.semibold, fontSize: 24, letterSpacing: -1, color: t.colors.text },
  accountList: { gap: 3 },
  accountName: { flexShrink: 1 },
  quickRow: { flexDirection: 'row', gap: 6 },
  quick: { height: 84, padding: 4, borderRadius: radii.small, backgroundColor: t.colors.raised, alignItems: 'center', justifyContent: 'center', gap: 8 },
  quickName: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: t.colors.muted, textAlign: 'center' },
  month: { paddingBottom: 4 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 }, // Android's 48 dp tap size
  seeAllText: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 0.88, color: t.colors.text },
  empty: { paddingVertical: 12 },
});
