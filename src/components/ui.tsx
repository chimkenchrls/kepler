import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { Animated, Pressable, type StyleProp, StyleSheet, Text, TextInput, type TextInputProps, View, type ViewStyle } from 'react-native';

import { fonts, radii, space, type Theme } from '../theme';
import { useStyles, useTheme } from '../prefs';

/** A card: surface colour, hairline border and a 1px lighter top edge. */
export function Surface({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={[styles.surface, style]}>
      <View style={styles.highlight} />
      {children}
    </View>
  );
}

/** Press feedback shared by Tile and Pill: border goes to lineStrong, the item springs to 0.97. */
function usePress() {
  const t = useTheme();
  // Made once per component: the value and its interpolations never change.
  const [press] = useState(() => {
    const p = new Animated.Value(0);
    // JS driver: borderColor can't run on the native driver, and one value drives both. bounciness 0 = no overshoot.
    const to = (toValue: number) => Animated.spring(p, { toValue, speed: 40, bounciness: 0, useNativeDriver: false }).start();
    return {
      onPressIn: () => to(1),
      onPressOut: () => to(0),
      animated: {
        transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] }) }],
        borderColor: p.interpolate({ inputRange: [0, 1], outputRange: [t.colors.line, t.colors.lineStrong] }),
      },
    };
  });
  return press;
}

/** A pressable Surface. `grow` makes it share a row evenly with its siblings. */
export function Tile({ onPress, style, children, accessibilityLabel, accessibilityHint, grow = false }: { onPress: () => void; style?: StyleProp<ViewStyle>; children: React.ReactNode; accessibilityLabel?: string; accessibilityHint?: string; grow?: boolean }) {
  const styles = useStyles(makeStyles);
  const { onPressIn, onPressOut, animated } = usePress();
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} style={grow && styles.grow}>
      <Animated.View style={[styles.surface, grow && styles.grow, style, animated]}>
        <View style={styles.highlight} />
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** The mono uppercase label, optionally numbered: `02 / CATEGORY`. */
export function Label({ index, children }: { index?: number; children: string }) {
  const t = useTheme();
  return <Text style={t.type.label}>{index === undefined ? children : `${String(index).padStart(2, '0')} / ${children}`}</Text>;
}

/** A pill button: solid (off-white, optional arrow in a dark circle) or outline. */
export function Pill({ label, onPress, variant = 'solid', arrow = false, disabled = false, large = false, grow = false }: {
  label: string; onPress: () => void; variant?: 'solid' | 'outline'; arrow?: boolean; disabled?: boolean; large?: boolean; grow?: boolean;
}) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { onPressIn, onPressOut, animated } = usePress();
  const solid = variant === 'solid';
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={grow && styles.grow}>
      <Animated.View style={[styles.pill, animated, solid && styles.pillSolid, arrow && styles.pillArrow, large && styles.pillLarge, disabled && styles.disabled]}>
        <Text style={[styles.pillText, solid && styles.pillTextSolid, large && styles.pillTextLarge]}>{label}</Text>
        {arrow && (
          <View style={[styles.arrow, large && styles.arrowLarge]}>
            <ArrowRight size={large ? 18 : 16} color={t.colors.text} />
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

/** A small mono pill: `58% USED`, `₱760 LEFT`, or red `₱500 OVER`. */
export function Tag({ children, tone = 'plain' }: { children: string; tone?: 'plain' | 'muted' | 'danger' }) {
  const styles = useStyles(makeStyles);
  return <Text style={[styles.tag, tone === 'muted' && styles.tagMuted, tone === 'danger' && styles.tagDanger]}>{children}</Text>;
}

/** A themed text field. */
export function Input({ style, ...props }: TextInputProps) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  return <TextInput placeholderTextColor={t.colors.faint} selectionColor={t.colors.muted} cursorColor={t.colors.text} {...props} style={[styles.input, style]} />;
}

/** A rounded track with a fill; red when over. `fraction` is spent / limit and may pass 1. */
export function ProgressTrack({ fraction, over = false, height = 6 }: { fraction: number; over?: boolean; height?: number }) {
  const styles = useStyles(makeStyles);
  const width = `${Math.min(Math.max(fraction, 0), 1) * 100}%` as const;
  return (
    <View style={[styles.track, { height }]}>
      <View style={[styles.fill, { width }, over && styles.fillOver]} />
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  surface: { backgroundColor: t.colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line, borderRadius: radii.card, padding: space.pad, overflow: 'hidden' },
  grow: { flex: 1 },
  highlight: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: t.colors.highlight },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 48, paddingHorizontal: 20, borderRadius: radii.pill, borderWidth: 1, borderColor: t.colors.line },
  pillSolid: { backgroundColor: t.colors.text },
  pillArrow: { paddingRight: 6 },
  pillLarge: { minHeight: 60, justifyContent: 'space-between', paddingLeft: 24, paddingRight: 8 },
  pillTextLarge: { fontFamily: fonts.semibold, letterSpacing: -0.2 },
  arrowLarge: { width: 44, height: 44 },
  pillText: { fontFamily: fonts.medium, fontSize: 16, color: t.colors.text },
  pillTextSolid: { color: t.colors.bg },
  arrow: { width: 36, height: 36, borderRadius: radii.pill, backgroundColor: t.colors.bg, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
  tag: { fontFamily: fonts.mono, fontSize: 11, color: t.colors.text, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill, overflow: 'hidden', backgroundColor: t.colors.highlight, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  tagMuted: { color: t.colors.muted },
  tagDanger: { color: t.colors.danger, backgroundColor: t.colors.dangerBg, borderColor: 'transparent' },
  input: { backgroundColor: t.colors.raised, borderRadius: radii.small, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.regular, fontSize: 16, color: t.colors.text },
  track: { backgroundColor: t.colors.track, borderRadius: radii.pill, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: t.colors.text, borderRadius: radii.pill },
  fillOver: { backgroundColor: t.colors.danger },
});
