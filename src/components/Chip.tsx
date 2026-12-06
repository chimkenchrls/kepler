import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fonts, radii, type Theme } from '../theme';
import { useStyles } from '../prefs';
import { PRESSED } from './ui';

/** One tappable choice in a row of chips; only one in a row is selected, unless the row is checkboxes (role="checkbox"). */
export function Chip({ label, selected, onPress, disabled = false, role = 'radio' }: { label: string; selected: boolean; onPress: () => void; disabled?: boolean; role?: 'radio' | 'checkbox' }) {
  const styles = useStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.chip, selected && styles.selected, disabled && styles.disabled, pressed && PRESSED]}
      accessibilityRole={role}
      accessibilityState={role === 'checkbox' ? { checked: selected, disabled } : { selected, disabled }}
    >
      <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
    </Pressable>
  );
}

/** Wraps a row of Chips onto as many lines as needed. */
export function Chips({ children }: { children: React.ReactNode }) {
  const styles = useStyles(makeStyles);
  return <View style={styles.row}>{children}</View>;
}

const makeStyles = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radii.pill, backgroundColor: t.colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  selected: { backgroundColor: t.colors.text, borderColor: t.colors.text },
  text: { fontFamily: fonts.medium, fontSize: 15, color: t.colors.text },
  selectedText: { color: t.colors.bg },
  disabled: { opacity: 0.5 },
});
