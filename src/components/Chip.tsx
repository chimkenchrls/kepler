import { Pressable, StyleSheet, Text, View } from 'react-native';

/** One tappable choice in a row of chips; only one in a row is selected. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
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
});
