import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addMonths } from '../rules/dates';
import { colors, fonts, radii } from '../theme';

/** A small pill: ‹ 2026 › for a 'YYYY-MM' month (the screen title shows the month name). Next stops at the current month. */
export function MonthSwitcher({ month, currentMonth, onChange }: { month: string; currentMonth: string; onChange: (month: string) => void }) {
  const atCurrentMonth = month >= currentMonth;
  return (
    <View style={styles.switcher}>
      <Pressable onPress={() => onChange(addMonths(month, -1))} accessibilityRole="button" accessibilityLabel="Previous month" style={styles.button}>
        <ChevronLeft size={16} color={colors.text} />
      </Pressable>
      <Text style={styles.year}>{month.slice(0, 4)}</Text>
      <Pressable
        onPress={() => onChange(addMonths(month, 1))}
        disabled={atCurrentMonth}
        accessibilityRole="button"
        accessibilityLabel="Next month"
        accessibilityState={{ disabled: atCurrentMonth }}
        style={styles.button}
      >
        <ChevronRight size={16} color={atCurrentMonth ? colors.decor : colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 2, padding: 3, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  button: { width: 40, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  year: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 0.66, color: colors.text },
});
