import { ArrowRight } from 'lucide-react-native';
import { useState } from 'react';
import { Animated, Pressable, type StyleProp, StyleSheet, Text, TextInput, type TextInputProps, View, type ViewStyle } from 'react-native';

import { colors, fonts, radii, space, type } from '../theme';

/** A card: surface colour, hairline border and a 1px lighter top edge. */
export function Surface({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  return (
    <View style={[styles.surface, style]}>
      <View style={styles.highlight} />
      {children}
    </View>
  );
}

/** Press feedback shared by Tile and Pill: border goes to lineStrong, the item springs to 0.97. */
function usePress() {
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
        borderColor: p.interpolate({ inputRange: [0, 1], outputRange: [colors.line, colors.lineStrong] }),
      },
    };
  });
  return press;
}

/** A pressable Surface. `grow` makes it share a row evenly with its siblings. */
export function Tile({ onPress, style, children, accessibilityLabel, accessibilityHint, grow = false }: { onPress: () => void; style?: StyleProp<ViewStyle>; children: React.ReactNode; accessibilityLabel?: string; accessibilityHint?: string; grow?: boolean }) {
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
  return <Text style={type.label}>{index === undefined ? children : `${String(index).padStart(2, '0')} / ${children}`}</Text>;
}

/** A pill button: solid (off-white, optional arrow in a dark circle) or outline. */
export function Pill({ label, onPress, variant = 'solid', arrow = false, disabled = false, large = false, grow = false }: {
  label: string; onPress: () => void; variant?: 'solid' | 'outline'; arrow?: boolean; disabled?: boolean; large?: boolean; grow?: boolean;
}) {
  const { onPressIn, onPressOut, animated } = usePress();
  const solid = variant === 'solid';
  return (
    <Pressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={grow && styles.grow}>
      <Animated.View style={[styles.pill, animated, solid && styles.pillSolid, arrow && styles.pillArrow, large && styles.pillLarge, disabled && styles.disabled]}>
        <Text style={[styles.pillText, solid && styles.pillTextSolid, large && styles.pillTextLarge]}>{label}</Text>
        {arrow && (
          <View style={[styles.arrow, large && styles.arrowLarge]}>
            <ArrowRight size={large ? 18 : 16} color={colors.text} />
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

/** A small mono pill: `58% USED`, `₱760 LEFT`, or red `₱500 OVER`. */
export function Tag({ children, tone = 'plain' }: { children: string; tone?: 'plain' | 'muted' | 'danger' }) {
  return <Text style={[styles.tag, tone === 'muted' && styles.tagMuted, tone === 'danger' && styles.tagDanger]}>{children}</Text>;
}

/** The decor `+` marks at a hero tile's corners (top only with `bottom={false}`). Wraps the tile. */
export function Crosshairs({ bottom = true, children }: { bottom?: boolean; children: React.ReactNode }) {
  const corners = bottom ? (['tl', 'tr', 'bl', 'br'] as const) : (['tl', 'tr'] as const);
  return (
    <View>
      {children}
      {corners.map((c) => (
        <View key={c} style={[styles.cross, c[0] === 't' ? { top: -5 } : { bottom: -5 }, c[1] === 'l' ? { left: -5 } : { right: -5 }]}>
          <View style={styles.crossH} />
          <View style={styles.crossV} />
        </View>
      ))}
    </View>
  );
}

/** A themed text field. */
export function Input({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={colors.faint} selectionColor={colors.muted} cursorColor={colors.text} {...props} style={[styles.input, style]} />;
}

/** A rounded track with a fill; red when over. `fraction` is spent / limit and may pass 1. */
export function ProgressTrack({ fraction, over = false, height = 6 }: { fraction: number; over?: boolean; height?: number }) {
  const width = `${Math.min(Math.max(fraction, 0), 1) * 100}%` as const;
  return (
    <View style={[styles.track, { height }]}>
      <View style={[styles.fill, { width }, over && styles.fillOver]} />
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, borderRadius: radii.card, padding: space.pad, overflow: 'hidden' },
  grow: { flex: 1 },
  highlight: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: colors.highlight },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 48, paddingHorizontal: 20, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.line },
  pillSolid: { backgroundColor: colors.text },
  pillArrow: { paddingRight: 6 },
  pillLarge: { minHeight: 60, justifyContent: 'space-between', paddingLeft: 24, paddingRight: 8 },
  pillTextLarge: { fontFamily: fonts.semibold, letterSpacing: -0.2 },
  arrowLarge: { width: 44, height: 44 },
  pillText: { fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  pillTextSolid: { color: colors.bg },
  arrow: { width: 36, height: 36, borderRadius: radii.pill, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.5 },
  tag: { fontFamily: fonts.mono, fontSize: 11, color: colors.text, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill, overflow: 'hidden', backgroundColor: colors.highlight, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  tagMuted: { color: colors.muted },
  tagDanger: { color: colors.danger, backgroundColor: colors.dangerBg, borderColor: 'transparent' },
  cross: { position: 'absolute', width: 9, height: 9, pointerEvents: 'none' },
  crossH: { position: 'absolute', top: 4, left: 0, width: 9, height: 1, backgroundColor: colors.decor },
  crossV: { position: 'absolute', left: 4, top: 0, width: 1, height: 9, backgroundColor: colors.decor },
  input: { backgroundColor: colors.raised, borderRadius: radii.small, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  track: { backgroundColor: colors.track, borderRadius: radii.pill, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.text, borderRadius: radii.pill },
  fillOver: { backgroundColor: colors.danger },
});
