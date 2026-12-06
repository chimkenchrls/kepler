import { ArrowRight } from 'lucide-react-native';
import { type LayoutChangeEvent, Pressable, type StyleProp, StyleSheet, Text, TextInput, type TextInputProps, View, type ViewStyle } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { fonts, radii, space, type Theme } from '../theme';
import { Spinner } from './Spinner';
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

/** Instant pressed look for plain Pressables: no animation, since rows, chips and grid tiles are tapped many times a day. */
export const PRESSED = { opacity: 0.6 };

// Press in fast, let go a touch slower; strong ease-out so the response starts at once. Obeys the phone's Remove animations.
const PRESS_IN = { duration: 100, easing: Easing.out(Easing.cubic) };
const PRESS_OUT = { duration: 150, easing: Easing.out(Easing.cubic) };

/** Press feedback shared by Tile and Pill, on the UI thread: border goes to lineStrong, the item shrinks about 3 px (0.97 at most). */
function usePress() {
  const t = useTheme();
  const p = useSharedValue(0);
  const width = useSharedValue(0);
  const animated = useAnimatedStyle(() => {
    // A fixed shrink, so a full-width card moves as little as a small tile.
    const scale = 1 - (1 - Math.max(0.97, 1 - 6 / Math.max(width.value, 1))) * p.value;
    return { transform: [{ scale }], borderColor: interpolateColor(p.value, [0, 1], [t.colors.line, t.colors.lineStrong]) };
  });
  return {
    onPressIn: () => p.set(withTiming(1, PRESS_IN)),
    onPressOut: () => p.set(withTiming(0, PRESS_OUT)),
    onLayout: (e: LayoutChangeEvent) => width.set(e.nativeEvent.layout.width),
    animated,
  };
}

/** A pressable Surface. `grow` makes it share a row evenly with its siblings. */
export function Tile({ onPress, style, children, accessibilityLabel, accessibilityHint, grow = false }: { onPress: () => void; style?: StyleProp<ViewStyle>; children: React.ReactNode; accessibilityLabel?: string; accessibilityHint?: string; grow?: boolean }) {
  const styles = useStyles(makeStyles);
  const { onPressIn, onPressOut, onLayout, animated } = usePress();
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint} style={grow && styles.grow}>
      <Animated.View onLayout={onLayout} style={[styles.surface, grow && styles.grow, style, animated]}>
        <View style={styles.highlight} />
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** The mono uppercase label: `CATEGORY`. Not numbered (decided 2026-12-04). */
export function Label({ children }: { children: string }) {
  const t = useTheme();
  return <Text style={t.type.label}>{children}</Text>;
}

/**
 * A pill button: solid (off-white, optional arrow in a dark circle) or outline. `busy` shows the Spinner (in the arrow's
 * place, else after the label) and takes no taps, without the faded look of `disabled`.
 */
export function Pill({ label, onPress, variant = 'solid', arrow = false, disabled = false, busy = false, large = false, grow = false }: {
  label: string; onPress: () => void; variant?: 'solid' | 'outline'; arrow?: boolean; disabled?: boolean; busy?: boolean; large?: boolean; grow?: boolean;
}) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { onPressIn, onPressOut, onLayout, animated } = usePress();
  const solid = variant === 'solid';
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: disabled || busy, busy }} style={grow && styles.grow}>
      <Animated.View onLayout={onLayout} style={[styles.pill, animated, solid && styles.pillSolid, arrow && styles.pillArrow, large && styles.pillLarge, disabled && !busy && styles.disabled]}>
        <Text style={[styles.pillText, solid && styles.pillTextSolid, large && styles.pillTextLarge]}>{label}</Text>
        {arrow && (
          <View style={[styles.arrow, large && styles.arrowLarge]}>
            {busy ? <Spinner size={large ? 18 : 14} /> : <ArrowRight size={large ? 18 : 16} color={t.colors.text} />}
          </View>
        )}
        {/* shortcut: an outline pill's halo assumes it sits on a Surface; pass the colour behind it if one ever doesn't. */}
        {busy && !arrow && <Spinner size={14} color={solid ? t.colors.bg : t.colors.text} halo={solid ? t.colors.text : t.colors.surface} />}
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
