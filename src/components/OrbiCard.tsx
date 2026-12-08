import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { loadSummary, orbiPost } from '../db/orbi';
import { getSetting, setSetting } from '../db/settings';
import { type CachedLine, lineText, parseCachedLine, shouldRefresh, summaryKey } from '../orbi/homeLine';
import type { HomeLineResponse } from '../orbi/protocol';
import { today } from '../rules/dates';
import { space, type Theme } from '../theme';
import { useStyles, usePrefs, useTheme } from '../prefs';
import { useReload } from '../useReload';
import { Orbi } from './Orbi';
import { Tile } from './ui';

/** Orbi's one line under today's number. Shows the saved line at once, then refreshes it in the background. */
export function OrbiCard() {
  const db = useSQLiteContext();
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { hideBalances, orbi } = usePrefs();
  const [line, setLine] = useState<CachedLine | null>(null);
  const [current, setCurrent] = useState<string | null>(null); // key of today's summary, once loaded

  useReload(
    useCallback(() => {
      let live = true;
      (async () => {
        const raw = await getSetting(db, 'orbi_line');
        const cached = parseCachedLine(raw);
        if (live) setLine(cached);
        const date = today();
        const summary = await loadSummary(db, date);
        const key = summaryKey(summary);
        if (live) setCurrent(key);
        if (!orbi || !shouldRefresh(cached, key, date)) return;
        const res = await orbiPost(db)<HomeLineResponse>('/home-line', { summary });
        if (!res.ok) return;
        const next: CachedLine = { text: res.data.text, mood: res.data.mood, key, day: date, count: cached?.day === date ? cached.count + 1 : 1 };
        await setSetting(db, 'orbi_line', JSON.stringify(next));
        if (live) setLine(next);
      })().catch(() => {}); // the card is a nicety: any failure leaves the cached line
      return () => { live = false; };
    }, [db, orbi]),
  );

  if (!orbi) {
    return (
      <Tile onPress={() => router.push('/orbi')} style={styles.card} accessibilityHint="Opens Orbi">
        <Orbi mood="happy" size={64} />
        <Text style={[t.type.bodySmall, styles.text]}>Meet Orbi, your money helper</Text>
        <ChevronRight size={16} color={t.colors.muted} />
      </Tile>
    );
  }
  if (!line) return null;
  return (
    <Tile onPress={() => router.push('/orbi')} style={styles.card} accessibilityHint="Opens Orbi">
      <Orbi mood={line.mood} size={64} />
      <Text style={[t.type.bodySmall, styles.text]}>{lineText(line, current, hideBalances)}</Text>
      <ChevronRight size={16} color={t.colors.muted} />
    </Tile>
  );
}

const makeStyles = (_t: Theme) => StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.gap },
  text: { flex: 1 },
});
