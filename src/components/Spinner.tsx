import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '../prefs';
import { HOME, orbitPoint } from '../rules/orbit';
import { GAP_R, PLANET_R, RING, SUN } from './Logo';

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
    // Wider than the logo's box: the planet swings past its edge.
    <Svg width={(size * 840) / 736} height={size} viewBox="-420 -368 840 736" aria-hidden>
      <Path d={RING} fillRule="evenodd" transform="rotate(-24)" fill={color} />
      <AnimatedCircle animatedProps={haloProps} r={GAP_R} fill={halo} />
      <AnimatedCircle animatedProps={planetProps} r={PLANET_R} fill={color} />
      <Circle {...SUN} fill={color} />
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
