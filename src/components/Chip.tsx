import { Pressable, StyleSheet, Text, View } from 'react-native';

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
      <Text style={selected && styles.selectedText}>{label}</Text>
    </Pressable>
  );
}

/** Wraps a row of Chips onto as many lines as needed. */
export function Chips({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#999', borderRadius: 16, paddingVertical: 8, paddingHorizontal: 14 },
  selected: { backgroundColor: '#1565c0', borderColor: '#1565c0' },
  selectedText: { color: '#fff' },
  disabled: { opacity: 0.5 },
});
