import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeOut,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useStyles, useTheme } from '../prefs';
import { HOME, orbitPoint } from '../rules/orbit';
import { fonts, type Theme } from '../theme';
import { GAP_R, PLANET_R, RING, SUN } from './Logo';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const LAP_MS = 10_000;
const SHOW_MS = 2200;
const POP = { duration: 400, easing: Easing.out(Easing.back(2)) };

/** The Kepler mark drawing itself, its planet orbiting the sun, then the name. Covers the app on every cold start; a tap skips it. */
export function Intro({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const still = useReducedMotion();
  const sun = useSharedValue(still ? 1 : 0);
  const ring = useSharedValue(still ? 1 : 0);
  const planet = useSharedValue(still ? 1 : 0);
  const lap = useSharedValue(0);

  useEffect(() => {
    if (!still) {
      sun.set(withTiming(1, POP));
      planet.set(withDelay(250, withTiming(1, POP)));
      ring.set(withDelay(300, withTiming(1, { duration: 500 })));
      lap.set(withDelay(600, withRepeat(withTiming(1, { duration: LAP_MS, easing: Easing.linear }), -1)));
    }
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
  }, [still, onDone, sun, planet, ring, lap]);

  const sunProps = useAnimatedProps(() => ({ r: SUN.r * sun.get() }));
  const ringProps = useAnimatedProps(() => ({ fillOpacity: ring.get() }));
  const planetProps = useAnimatedProps(() => {
    const p = orbitPoint(HOME + 2 * Math.PI * lap.get());
    return { cx: p.x, cy: p.y, r: PLANET_R * planet.get() };
  });
  // A disc the colour of the page rides with the planet and keeps the logo's gap in the ring round it. Not a mask:
  // react-native-svg on Android gets rotated masks wrong (see Logo).
  const haloProps = useAnimatedProps(() => {
    const p = orbitPoint(HOME + 2 * Math.PI * lap.get());
    return { cx: p.x, cy: p.y };
  });

  return (
    <Animated.View exiting={FadeOut.duration(250)} style={[StyleSheet.absoluteFill, styles.cover]}>
      <Pressable onPress={onDone} style={styles.fill} accessibilityRole="button" accessibilityLabel="Kepler. Tap to skip">
        {/* Wider than the logo's own box: the planet swings past its edge on the way round. */}
        <Svg width={210} height={184} viewBox="-420 -368 840 736" aria-hidden>
          <AnimatedPath animatedProps={ringProps} d={RING} fillRule="evenodd" transform="rotate(-24)" fill={t.colors.text} />
          <AnimatedCircle animatedProps={haloProps} r={GAP_R} fill={t.colors.bg} />
          <AnimatedCircle animatedProps={planetProps} fill={t.colors.text} />
          <AnimatedCircle animatedProps={sunProps} cx={SUN.cx} cy={SUN.cy} fill={t.colors.text} />
        </Svg>
        <Animated.View entering={FadeInDown.delay(900).duration(450)}>
          <Text style={styles.word}>Kepler</Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(1300).duration(450)}>
          <Text style={t.type.bodySmall}>How much can I spend today?</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  cover: { backgroundColor: t.colors.bg, zIndex: 10 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24 },
  word: { fontFamily: fonts.semibold, fontSize: 44, letterSpacing: -2.2, color: t.colors.text },
});
