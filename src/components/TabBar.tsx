import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { createContext, type RefObject, useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii, shadow, space } from '../theme';

export type Target = RefObject<React.ComponentRef<typeof View> | null>;

const BAR_HEIGHT = 64;
const BAR_BOTTOM = 20;
const DOT = 44;

/** What the tab layout shares with its screens: the room to leave at the bottom, and where the bar's blur reads from. */
export const TabBarContext = createContext<{ space: number; setBlurTarget: (t: Target) => void }>({ space: 0, setBlurTarget: () => {} });

/** Room the floating bar takes from the bottom of the screen, plus a little breathing space. */
export function useTabBarRoom() {
  return BAR_HEIGHT + BAR_BOTTOM + useSafeAreaInsets().bottom + space.gutter;
}

/**
 * The floating, frosted tab bar: 5 equal fixed slots, and one highlight circle that slides to the active tab.
 * The + route never takes the highlight; its tabPress listener opens the add form.
 * Alerts is a route in the tabs (so the bar stays on it) but gets no slot; while it's open no slot is highlighted.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, target }: BottomTabBarProps & { target: Target | null }) {
  const insets = useSafeAreaInsets();
  const [slot, setSlot] = useState(0);
  const x = useSharedValue(0);
  const tabs = state.routes.filter((r) => r.name !== 'alerts');
  const active = tabs.findIndex((r) => r.key === state.routes[state.index].key);

  useEffect(() => {
    // Critically damped: glides in about 250 ms with no bounce.
    if (slot && active >= 0) x.set(withSpring(active * slot, { duration: 250, dampingRatio: 1 }));
  }, [active, slot, x]);
  const highlight = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width / tabs.length;
    x.set(Math.max(active, 0) * w); // first layout: jump, don't glide
    setSlot(w);
  };

  return (
    <View style={[styles.bar, { bottom: insets.bottom + BAR_BOTTOM }]}>
      <BlurView
        blurTarget={target ?? undefined}
        blurMethod={target ? 'dimezisBlurViewSdk31Plus' : 'none'}
        tint="dark"
        intensity={60}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.row} onLayout={onLayout} accessibilityRole="tablist">
        {slot > 0 && active >= 0 && <Animated.View style={[styles.highlight, { left: (slot - DOT) / 2 }, highlight]} />}
        {tabs.map((route, i) => {
          const { options } = descriptors[route.key];
          const focused = active === i;
          const isAdd = route.name === 'add';
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const icon = (color: string) => options.tabBarIcon?.({ focused, color, size: 22 });
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.slot}
              accessibilityRole={isAdd ? 'button' : 'tab'}
              accessibilityLabel={options.title}
              accessibilityState={isAdd ? undefined : { selected: focused }}
            >
              {isAdd ? <View style={styles.add}>{icon(colors.bg)}</View> : <TabIcon focused={focused} idle={icon(colors.muted)} active={icon(colors.text)} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Two copies of the icon, cross-faded, so the colour fades from muted to text. */
function TabIcon({ focused, idle, active }: { focused: boolean; idle: React.ReactNode; active: React.ReactNode }) {
  const on = useAnimatedStyle(() => ({ opacity: withTiming(focused ? 1 : 0, { duration: 200 }) }));
  return (
    <View>
      {idle}
      <Animated.View style={[StyleSheet.absoluteFill, on]}>{active}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: space.gutter,
    right: space.gutter,
    height: BAR_HEIGHT,
    borderRadius: radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    overflow: 'hidden',
    boxShadow: shadow,
  },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  slot: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' },
  highlight: { position: 'absolute', top: (BAR_HEIGHT - DOT) / 2 - StyleSheet.hairlineWidth, width: DOT, height: DOT, borderRadius: radii.pill, backgroundColor: colors.track },
  add: { width: DOT, height: DOT, borderRadius: radii.pill, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
});
