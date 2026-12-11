import { router } from 'expo-router';
import { Check, Flame } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { StreakState } from '../db/streak';
import { useStyles, useTheme } from '../prefs';
import { nextPrize, streakLabel } from '../rules/streak';
import { fonts, radii, space, type Theme } from '../theme';
import { Pill, PRESSED, Surface, Tag } from './ui';

/** The daily streak on Home: how many days, the next prize, this week, and the button for a day with nothing to log. */
export function StreakCard({ streak: { days, todayCounts, planets, best, week }, onSpentNothing }: { streak: StreakState; onSpentNothing: () => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const prize = nextPrize(days, planets, best);
  const spoken = [days > 0 ? `Streak: ${streakLabel(days)}` : streakLabel(days), todayCounts ? 'Done for today' : 'Today not counted yet', ...(prize ? [prize.toLowerCase()] : [])];
  return (
    <Surface style={styles.card}>
      {/* hitSlop: the card's edges open the Streak screen too. */}
      <Pressable onPress={() => router.push('/streak')} hitSlop={space.pad} accessibilityRole="button" accessibilityLabel={spoken.join('. ')} accessibilityHint="Opens your streak" style={({ pressed }) => [styles.top, pressed && PRESSED]}>
        <View style={styles.head}>
          <View style={styles.count}>
            <Flame size={22} color={t.colors.text} fill={t.colors.text} />
            <Text style={styles.days}>{streakLabel(days)}</Text>
          </View>
          {prize && <Tag>{prize}</Tag>}
        </View>
        <View style={styles.week}>
          {week.map(({ letter, state }, i) => (
            <View key={i} style={styles.day}>
              <View style={[styles.circle, state === 'on' && styles.on, state === 'today' && styles.today]}>
                {state === 'on' && <Check size={14} strokeWidth={3.5} color={t.colors.bg} />}
              </View>
              <Text style={styles.letter}>{letter}</Text>
            </View>
          ))}
        </View>
        {todayCounts && <Text style={[t.type.bodySmall, styles.done]}>Done for today</Text>}
      </Pressable>
      {!todayCounts && <Pill label="I spent nothing today" variant="outline" onPress={onSpentNothing} />}
    </Surface>
  );
}

/** The streak as a small number, by Home's date: a solid flame once today counts. */
export function StreakNumber({ days, todayCounts }: { days: number; todayCounts: boolean }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      onPress={() => router.push('/streak')}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`${days > 0 ? `Streak: ${streakLabel(days)}` : streakLabel(days)}. ${todayCounts ? 'Done for today' : 'Today not counted yet'}`}
      accessibilityHint="Opens your streak"
      style={({ pressed }) => [styles.number, pressed && PRESSED]}
    >
      <Flame size={15} color={t.colors.text} fill={todayCounts ? t.colors.text : 'none'} />
      <Text style={styles.numberText}>{days}</Text>
    </Pressable>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  card: { gap: 14 },
  top: { gap: 14 },
  // On a narrow phone or with large text, the tag drops under the count.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  count: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  days: { fontFamily: fonts.semibold, fontSize: 22, letterSpacing: -0.7, color: t.colors.text, flexShrink: 1 },
  week: { flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', gap: 6 },
  circle: { width: 26, height: 26, borderRadius: radii.pill, backgroundColor: t.colors.raised, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: t.colors.text },
  today: { backgroundColor: 'transparent', borderWidth: 2, borderColor: t.colors.muted },
  letter: { fontFamily: fonts.mono, fontSize: 11, color: t.colors.muted },
  // The margin keeps the date line its own height, so the greeting doesn't jump when the number loads in.
  number: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, marginVertical: -9, paddingHorizontal: 12, borderRadius: radii.pill, backgroundColor: t.colors.highlight, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  numberText: { fontFamily: fonts.mono, fontSize: 14, color: t.colors.text },
  done: { textAlign: 'center', paddingVertical: 14 },
});
