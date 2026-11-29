import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { addMonths, monthLabel } from '../rules/dates';

/** "‹ Nov 2026 ›" for a 'YYYY-MM' month. Next stops at the current month: no future months. */
export function MonthSwitcher({ month, currentMonth, onChange }: { month: string; currentMonth: string; onChange: (month: string) => void }) {
  const atCurrentMonth = month >= currentMonth;
  return (
    <View style={styles.switcher}>
      <Pressable onPress={() => onChange(addMonths(month, -1))} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={12}>
        <MaterialIcons name="chevron-left" size={28} />
      </Pressable>
      <Text style={styles.month}>{monthLabel(month)}</Text>
      <Pressable
        onPress={() => onChange(addMonths(month, 1))}
        disabled={atCurrentMonth}
        accessibilityRole="button"
        accessibilityLabel="Next month"
        accessibilityState={{ disabled: atCurrentMonth }}
        hitSlop={12}
        style={atCurrentMonth && styles.disabled}
      >
        <MaterialIcons name="chevron-right" size={28} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, paddingVertical: 12 },
  month: { fontSize: 18, fontWeight: '600', minWidth: 100, textAlign: 'center' },
  disabled: { opacity: 0.25 },
});
