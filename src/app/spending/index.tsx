import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CategoryIcon } from '../../components/CategoryIcon';
import { MonthSwitcher } from '../../components/MonthSwitcher';
import { Screen } from '../../components/Screen';
import { Loading, useLoaded } from '../../components/Spinner';
import { Label, PRESSED, ProgressTrack, Surface } from '../../components/ui';
import type { EntryRow } from '../../db/entries';
import { loadSpending } from '../../db/spending';
import { isMonth, monthLabel, monthName, monthOf, today } from '../../rules/dates';
import { type FeesCategory, percent, whereItWent } from '../../rules/spending';
import { fonts, radii, type Theme } from '../../theme';
import { useAmounts, useStyles, useTheme } from '../../prefs';

/** Where it went: one month's spending by Category, biggest first; each row opens that Category's Entries. */
export default function WhereItWentScreen() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const { amount, label } = useAmounts();
  const params = useLocalSearchParams<{ month?: string }>();
  const [month, setMonth] = useState(() => isMonth(params.month) ? params.month : monthOf(today()));
  // Remembers its month: nothing shows until the picked month is in, never last month's lines under this month's title.
  const [loaded, setLoaded] = useState<{ month: string; entries: EntryRow[]; fees: FeesCategory } | null>(null);

  // Reload on coming back into view (e.g. after editing an Entry in the drill-down) and on a month change.
  useFocusEffect(
    useCallback(() => {
      let live = true; // a slower, older load must not land after a newer one
      loadSpending(db, month).then((s) => live && setLoaded({ month, ...s }));
      return () => {
        live = false;
      };
    }, [db, month]),
  );

  const shown = useLoaded(loaded?.month === month);
  const spending = shown && loaded ? whereItWent(loaded.entries, loaded.fees) : null;
  const biggest = spending?.lines[0]?.amount ?? 0;

  return (
    <Screen header={{ title: 'Where it went', back: 'BACK', right: <MonthSwitcher month={month} currentMonth={monthOf(today())} onChange={setMonth} /> }}>
      {!spending && <Loading />}
      {spending?.total === 0 && (
        <Surface>
          <Text style={t.type.bodySmall}>No spending in {monthLabel(month)}.</Text>
        </Surface>
      )}
      {spending && spending.total > 0 && (
        <>
          <Surface style={styles.summary}>
            <Label>{monthName(month)}</Label>
            <View style={styles.totalRow}>
              <Text style={[t.type.budgetAmount, styles.total]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label(spending.total)}>
                {amount(spending.total)}
              </Text>
              <Text style={t.type.bodySmall}>spent</Text>
            </View>
          </Surface>
          <Surface style={styles.card}>
            {spending.lines.map((l, i) => (
              <Pressable
                key={l.categoryId}
                onPress={() => router.push({ pathname: '/spending/[categoryId]', params: { categoryId: l.categoryId, month } })}
                accessibilityRole="button"
                accessibilityLabel={`${l.name}, ${label(l.amount)}, ${percent(l.share)} of spending`}
                accessibilityHint="Shows its entries"
                style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && PRESSED]}
              >
                <View style={styles.disc}>
                  <CategoryIcon icon={l.icon} size={17} />
                </View>
                <View style={styles.text}>
                  <View style={styles.top}>
                    <Text style={styles.name} numberOfLines={1}>{l.name}</Text>
                    <Text style={t.type.mono}>{amount(l.amount)} · {percent(l.share)}</Text>
                  </View>
                  <ProgressTrack fraction={l.amount / biggest} height={4} />
                </View>
                <ChevronRight size={18} color={t.colors.muted} />
              </Pressable>
            ))}
          </Surface>
        </>
      )}
    </Screen>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  summary: { gap: 8 },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  total: { lineHeight: 56, flexShrink: 1 },
  card: { paddingVertical: 0, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  disc: { width: 36, height: 36, borderRadius: radii.pill, backgroundColor: t.colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: t.colors.text },
});
