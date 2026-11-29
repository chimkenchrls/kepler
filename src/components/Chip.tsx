import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radii } from '../theme';

/** One tappable choice in a row of chips; only one in a row is selected. */
export function Chip({ label, selected, onPress, disabled = false }: { label: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.chip, selected && styles.selected, disabled && styles.disabled]}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
    >
      <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
    </Pressable>
  );
}

/** Wraps a row of Chips onto as many lines as needed. */
export function Chips({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radii.pill, backgroundColor: colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  selected: { backgroundColor: colors.text, borderColor: colors.text },
  text: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  selectedText: { color: colors.bg },
  disabled: { opacity: 0.5 },
});
