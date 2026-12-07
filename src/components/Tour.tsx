import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useStyles, useTheme } from '../prefs';
import { type Box, bubbleSide, hole, STOPS } from '../rules/tour';
import { radii, space, type Theme } from '../theme';
import { Orbi } from './Orbi';
import { Label, Pill, PRESSED } from './ui';

// Home's jump to the top, and the screen above it closing, must finish before anything is measured.
const SETTLE_MS = 400;
const GAP = 12;
const CORNER = radii.hero + 8; // the big number's corner, plus the hole's padding

const targets: Record<string, ViewInstance | null> = {};

/** A ref for something the tour points at: `ref={tourTarget('number')}`. */
export const tourTarget = (key: string) => (view: ViewInstance | null) => {
  targets[key] = view;
};

const measure = (view: ViewInstance | null | undefined) =>
  new Promise<Box | null>((resolve) => (view ? view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height })) : resolve(null)));

/** Each stop whose target is on screen, with the area to light, counted from the overlay's own corner. */
async function findStops(overlay: ViewInstance | null) {
  const [me, ...boxes] = await Promise.all([measure(overlay), ...STOPS.map((s) => measure(targets[s.key]))]);
  return STOPS.flatMap((stop, i) => {
    const box = boxes[i];
    if (!me || !box?.width || !box.height) return [];
    return [{ ...stop, lit: hole({ ...box, x: box.x - me.x, y: box.y - me.y }, me) }];
  });
}

/** A rounded rectangle as an SVG path. */
function rounded({ x, y, width, height }: Box) {
  const r = Math.min(CORNER, width / 2, height / 2);
  const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return `M${x + r} ${y}h${width - 2 * r}${arc(r, r)}v${height - 2 * r}${arc(-r, r)}h${2 * r - width}${arc(-r, -r)}v${2 * r - height}${arc(r, -r)}Z`;
}

/**
 * Orbi's tour of Home: the screen dims, one thing stays lit, and Orbi explains it in a bubble. It lies over the tabs and
 * their bar, and takes every touch from the moment it opens.
 */
export function Tour({ onEnd }: { onEnd: () => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const overlay = useRef<ViewInstance>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [stops, setStops] = useState<Awaited<ReturnType<typeof findStops>>>([]);
  const [at, setAt] = useState(0);

  useEffect(() => {
    if (!size) return;
    let open = true;
    const timer = setTimeout(async () => {
      const found = await findStops(overlay.current);
      if (!open) return;
      if (found.length === 0) onEnd();
      else setStops(found);
    }, SETTLE_MS);
    return () => {
      open = false;
      clearTimeout(timer);
    };
  }, [size, onEnd]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onEnd();
      return true;
    });
    return () => subscription.remove();
  }, [onEnd]);

  const stop = stops[Math.min(at, stops.length - 1)];
  const text = stop?.text;
  useEffect(() => {
    if (!text) return;
    scroll.current?.scrollTo({ y: 0, animated: false });
    AccessibilityInfo.announceForAccessibility(text);
  }, [text]);

  const last = at >= stops.length - 1;
  const fade = still ? undefined : FadeIn.duration(200);

  function bubble(lit: Box, { height }: { height: number }) {
    const bottom = lit.y + lit.height;
    return bubbleSide(lit, height) === 'above'
      ? { place: { bottom: height - lit.y + GAP }, maxHeight: lit.y - GAP - insets.top }
      : { place: { top: bottom + GAP }, maxHeight: height - bottom - 2 * GAP - insets.bottom };
  }
  const { place, maxHeight } = stop && size ? bubble(stop.lit, size) : {};

  return (
    <View ref={overlay} collapsable={false} style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {stop && size && (
        <Animated.View entering={fade} style={StyleSheet.absoluteFill}>
          <View style={styles.dim}>
            <Svg width={size.width} height={size.height}>
              <Path d={`M0 0H${size.width}V${size.height}H0Z${rounded(stop.lit)}`} fill={t.colors.scrim} fillRule="evenodd" />
            </Svg>
          </View>
          <View style={[styles.place, place]}>
            <View style={[styles.bubble, { maxHeight }]} accessibilityViewIsModal>
              <ScrollView ref={scroll} style={styles.words} persistentScrollbar>
                <Animated.Text key={stop.key} entering={fade} style={t.type.body}>{stop.text}</Animated.Text>
              </ScrollView>
              <View style={styles.row}>
                <View style={styles.side}>
                  <Orbi size={36} />
                  <Label>{`${stops.indexOf(stop) + 1} of ${stops.length}`}</Label>
                </View>
                <View style={styles.side}>
                  <Pressable onPress={onEnd} accessibilityRole="button" style={({ pressed }) => [styles.quiet, pressed && PRESSED]}>
                    <Text style={t.type.label}>{last ? 'Done' : 'Skip'}</Text>
                  </Pressable>
                  <Pill
                    label={last ? 'Add an Account' : 'Next'}
                    onPress={() => {
                      if (!last) return setAt(at + 1);
                      onEnd();
                      router.push('/accounts/edit');
                    }}
                  />
                </View>
              </View>
            </View>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  place: { position: 'absolute', left: space.gutter, right: space.gutter, alignItems: 'center' },
  bubble: { width: '100%', maxWidth: 420, gap: space.gap, padding: 12, paddingLeft: space.pad, backgroundColor: t.colors.surface, borderRadius: radii.hero, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line, boxShadow: t.shadow },
  // Huge text scrolls; the buttons under it always show.
  words: { flexGrow: 0, flexShrink: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  quiet: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }, // Android's 48 dp tap size
});
