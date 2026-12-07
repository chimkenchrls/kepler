import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, type SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { useTheme } from '../prefs';

const WAVE_MS = 1200;

/** Three dots hopping one after another while Orbi thinks. Still under Remove animations. */
export function TypingDots() {
  const still = useReducedMotion();
  const wave = useSharedValue(0);

  useEffect(() => {
    if (!still) wave.set(withRepeat(withTiming(1, { duration: WAVE_MS, easing: Easing.linear }), -1));
    return () => cancelAnimation(wave);
  }, [still, wave]);

  return (
    <View style={styles.row} accessible accessibilityLiveRegion="polite" accessibilityLabel="Orbi is thinking">
      {[0, 1, 2].map((i) => <Dot key={i} index={i} wave={wave} />)}
    </View>
  );
}

function Dot({ index, wave }: { index: number; wave: SharedValue<number> }) {
  const t = useTheme();
  const hop = useAnimatedStyle(() => {
    const at = (wave.get() - index * 0.15 + 1) % 1; // each dot starts a little after the one before
    const up = at < 0.4 ? Math.sin((at / 0.4) * Math.PI) : 0; // hops, then rests
    return { opacity: 0.4 + 0.6 * up, transform: [{ translateY: -4 * up }] };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: t.colors.text }, hop]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 20 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
});
