import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addMonths } from '../rules/dates';
import { fonts, radii, type Theme } from '../theme';
import { useStyles, useTheme } from '../prefs';
import { PRESSED } from './ui';

/** A small pill: ‹ 2026 › for a 'YYYY-MM' month (the screen title shows the month name). Next stops at the current month. */
export function MonthSwitcher({ month, currentMonth, onChange }: { month: string; currentMonth: string; onChange: (month: string) => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const atCurrentMonth = month >= currentMonth;
  return (
    <View style={styles.switcher}>
      <Pressable onPress={() => onChange(addMonths(month, -1))} accessibilityRole="button" accessibilityLabel="Previous month" style={({ pressed }) => [styles.button, pressed && PRESSED]}>
        <ChevronLeft size={16} color={t.colors.text} />
      </Pressable>
      <Text style={styles.year}>{month.slice(0, 4)}</Text>
      <Pressable
        onPress={() => onChange(addMonths(month, 1))}
        disabled={atCurrentMonth}
        accessibilityRole="button"
        accessibilityLabel="Next month"
        accessibilityState={{ disabled: atCurrentMonth }}
        style={({ pressed }) => [styles.button, pressed && PRESSED]}
      >
        <ChevronRight size={16} color={atCurrentMonth ? t.colors.decor : t.colors.text} />
      </Pressable>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 2, padding: 3, borderRadius: radii.pill, backgroundColor: t.colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  button: { width: 40, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  year: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 0.66, color: t.colors.text },
});
