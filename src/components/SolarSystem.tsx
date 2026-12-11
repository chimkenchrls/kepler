import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse } from 'react-native-svg';

import { useStyles, useTheme } from '../prefs';
import { systemLayout } from '../rules/streak';
import { space, type Theme } from '../theme';
import { Planet } from './Planet';
import { Label, Surface } from './ui';

const LOOP_MS = 72_000;
const FLAT = 0.78; // an orbit's height to its width
const DEGREES = -24;
const TILT = (DEGREES * Math.PI) / 180;
const SIZE = 42 * 0.6;

/** The sun and the planets found, moving round it. Still under Remove animations. */
export function SolarSystem({ planets }: { planets: number }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const still = useReducedMotion();
  const loop = useSharedValue(0);
  const { orbits, places } = systemLayout(planets);

  useEffect(() => {
    if (!still) loop.set(withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1));
    return () => cancelAnimation(loop);
  }, [still, loop]);

  return (
    <Surface style={styles.tile}>
      <View style={styles.sky}>
        <Svg width={300} height={240} viewBox="-150 -120 300 240" aria-hidden>
          {orbits.map(({ a, dashed }) => (
            <Ellipse key={a} rx={a} ry={a * FLAT} transform={`rotate(${DEGREES})`} fill="none" stroke={t.colors.decor} strokeDasharray={dashed ? '3 6' : undefined} />
          ))}
          <Circle r={17} fill={t.colors.text} />
        </Svg>
        {places.map(({ orbit, phase }, i) => (
          <Orbiting key={i} index={i} a={orbits[orbit].a} phase={phase} laps={6 - orbit} loop={loop} />
        ))}
      </View>
      <View style={styles.label}>
        <Label>{planets === 0 ? 'No planets yet' : planets === 1 ? '1 planet found' : `${planets} planets found`}</Label>
      </View>
    </Surface>
  );
}

/** A planet on its orbit. It moves as a view, so the drawing isn't redrawn every frame. `laps` per loop is whole, so the loop has no jump. */
function Orbiting({ index, a, phase, laps, loop }: { index: number; a: number; phase: number; laps: number; loop: SharedValue<number> }) {
  const place = useAnimatedStyle(() => {
    const m = phase + 2 * Math.PI * laps * loop.get();
    const x = a * Math.cos(m);
    const y = a * FLAT * Math.sin(m);
    return { transform: [{ translateX: x * Math.cos(TILT) - y * Math.sin(TILT) }, { translateY: x * Math.sin(TILT) + y * Math.cos(TILT) }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 150 - SIZE / 2, top: 120 - SIZE / 2 }, place]}>
      <Planet index={index} size={SIZE} />
    </Animated.View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  tile: { padding: 0, paddingBottom: 14, backgroundImage: `radial-gradient(circle at 45% 52%, ${t.colors.raised} 0%, ${t.colors.bg} 70%)` },
  // 300 x 240 on every phone: on a 320-wide one only its empty edges are cut off.
  sky: { width: 300, height: 240, alignSelf: 'center' },
  label: { paddingHorizontal: space.pad },
});
