import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse } from 'react-native-svg';

import { useTheme } from '../prefs';
import { HOME, orbitPoint } from '../rules/orbit';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const LAP_MS = 1000;
const MIN_LOADING_MS = 1000;

/**
 * The Kepler mark with its planet lapping the sun once a second, as in the Intro. `size` is the height in points.
 * `halo` is the colour behind it: a disc of it rides with the planet to keep the ring's gap (see Intro). Still under
 * Remove animations.
 */
export function Spinner({ size = 16, color, halo }: { size?: number; color?: string; halo?: string }) {
  const t = useTheme();
  color ??= t.colors.text;
  halo ??= t.colors.bg;
  const still = useReducedMotion();
  const lap = useSharedValue(0);

  useEffect(() => {
    if (!still) lap.set(withRepeat(withTiming(1, { duration: LAP_MS, easing: Easing.linear }), -1));
    return () => cancelAnimation(lap);
  }, [still, lap]);

  const haloProps = useAnimatedProps(() => {
    const p = orbitPoint(HOME + 2 * Math.PI * lap.get());
    return { cx: p.x, cy: p.y };
  });
  const planetProps = useAnimatedProps(() => {
    const p = orbitPoint(HOME + 2 * Math.PI * lap.get());
    return { cx: p.x, cy: p.y };
  });

  return (
    // Wider than the logo's box: the planet swings past its edge. A heavier ring when small, as in Logo.
    <Svg width={(size * 760) / 620} height={size} viewBox="-380 -310 760 620" aria-hidden>
      <Ellipse rx={320} ry={215} transform="rotate(-24)" fill="none" stroke={color} strokeWidth={size < 20 ? 64 : 48} />
      <AnimatedCircle animatedProps={haloProps} r={110} fill={halo} />
      <AnimatedCircle animatedProps={planetProps} r={66} fill={color} />
      <Circle cx={-217} cy={96} r={76} fill={color} />
    </Svg>
  );
}

/**
 * True once `ready` is, but no sooner than a second after loading started, so a screen's spinner never just blinks.
 * Goes false at once when `ready` does (a month change), and the second starts again.
 */
export function useLoaded(ready: boolean) {
  const [waited, setWaited] = useState(ready);
  const [wasReady, setWasReady] = useState(ready);
  if (ready !== wasReady) {
    // Adjusted while rendering, React's way to reset state when an input changes: a new load starts its second.
    setWasReady(ready);
    if (!ready) setWaited(false);
  }
  useEffect(() => {
    if (waited) return;
    const timer = setTimeout(() => setWaited(true), MIN_LOADING_MS);
    return () => clearTimeout(timer);
  }, [waited]);
  return ready && waited;
}

/** A screen's spinner while its data loads. */
export function Loading() {
  return (
    <View style={styles.loading} accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
      <Spinner size={32} />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', paddingVertical: 80 },
});
