import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { EntryItem } from '../../components/EntryItem';
import { Screen } from '../../components/Screen';
import { Loading, useLoaded } from '../../components/Spinner';
import { Label, Surface } from '../../components/ui';
import type { EntryRow } from '../../db/entries';
import { loadSpending } from '../../db/spending';
import { isMonth, monthLabel, monthOf, today } from '../../rules/dates';
import { spentOn } from '../../rules/budget';
import { entriesIn, type FeesCategory, whereItWent } from '../../rules/spending';
import { useAmounts, useTheme } from '../../prefs';

/** One Category's Entries in a month, newest first, behind its line in Where it went. */
export default function CategorySpendingScreen() {
  const t = useTheme();
  const db = useSQLiteContext();
  const { amount, label } = useAmounts();
  const params = useLocalSearchParams<{ categoryId: string; month?: string }>();
  const { categoryId } = params;
  const month = isMonth(params.month) ? params.month : monthOf(today());
  // `name` outlives the Category's last Entry being edited away, so the title stays.
  const [loaded, setLoaded] = useState<{ entries: EntryRow[]; fees: FeesCategory; name: string } | null>(null);

  // Reload on coming back from editing an Entry.
  useFocusEffect(
    useCallback(() => {
      let live = true; // a slower, older load must not land after a newer one
      loadSpending(db, month).then(({ entries, fees }) => {
        if (!live) return;
        const line = whereItWent(entries, fees).lines.find((l) => l.categoryId === categoryId);
        setLoaded((prev) => ({ entries, fees, name: line?.name ?? (categoryId === fees.id ? fees.name : prev?.name ?? '') }));
      });
      return () => {
        live = false;
      };
    }, [db, month, categoryId]),
  );

  const shown = useLoaded(loaded !== null);
  const rows = shown && loaded ? entriesIn(loaded.entries, categoryId, loaded.fees.id) : null;
  const total = loaded ? spentOn(loaded.entries, categoryId, loaded.fees.id) : 0;

  return (
    <Screen header={{ title: loaded?.name ?? 'Category', back: 'BACK' }}>
      {!rows && <Loading />}
      {rows && (
        <Surface style={styles.summary}>
          <Label>{monthLabel(month)}</Label>
          <Text style={[t.type.title, styles.total]} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={label(total)}>{amount(total)}</Text>
        </Surface>
      )}
      {rows?.length === 0 && (
        <Surface>
          <Text style={t.type.bodySmall}>Nothing in this Category in {monthLabel(month)}.</Text>
        </Surface>
      )}
      {rows && rows.length > 0 && (
        <Surface style={styles.card}>
          {rows.map((e, i) => <EntryItem key={e.id} entry={e} divider={i > 0} spent={e.fee ?? undefined} />)}
        </Surface>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { gap: 8 },
  total: { flexShrink: 1 },
  card: { paddingVertical: 0, paddingHorizontal: 14 },
});
