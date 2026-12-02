import { BlurTargetView, BlurView } from 'expo-blur';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { type RefObject, useCallback, useContext, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, space } from '../theme';
import { Logo } from './Logo';
import { TabBarContext } from './TabBar';

/** One compact row: a back arrow (`back`), `left` (e.g. a close button) or the Kepler logo; the crumb; then `right`. */
type Header = { crumb: string; back?: boolean; left?: React.ReactNode; right?: React.ReactNode };

/**
 * A themed screen: glow background, scrolling content under a glass header, and the grain on top.
 * `overlay` floats over the content (e.g. a Save pill); `bottom` is extra room it needs at the end of the scroll.
 */
export function Screen({ header, children, overlay, bottom = 0 }: { header: Header; children: React.ReactNode; overlay?: React.ReactNode; bottom?: number }) {
  const insets = useSafeAreaInsets();
  const target = useRef<React.ComponentRef<typeof View>>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  // Inside the tabs: leave room for the floating bar, and let it blur this screen while it's focused.
  const tabBar = useContext(TabBarContext);
  const { setBlurTarget } = tabBar;
  useFocusEffect(useCallback(() => setBlurTarget(target), [setBlurTarget]));
  return (
    <View style={styles.root}>
      {/* The BlurView must sit outside the view it blurs, so the header comes after the target. */}
      <BlurTargetView ref={target} style={styles.root}>
        <View style={styles.glow} />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingTop: headerHeight + space.gutter, paddingBottom: Math.max(tabBar.space, insets.bottom + 32) + bottom }]}
        >
          {children}
        </ScrollView>
      </BlurTargetView>
      <GlassHeader {...header} target={target} onHeight={setHeaderHeight} />
      {overlay}
      {/* The wrapper lets taps through: Android's Image ignores pointerEvents, a View honours it. */}
      <View style={styles.grain}>
        <Image source={require('../../assets/grain.png')} resizeMode="repeat" style={styles.grainImage} accessible={false} />
      </View>
    </View>
  );
}

/** The frosted header. Below Android 12 the blur falls back to a tint. */
function GlassHeader({ crumb, back, left, right, target, onHeight }: Header & { target: RefObject<React.ComponentRef<typeof View> | null>; onHeight: (h: number) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <BlurView
      blurTarget={target}
      blurMethod="dimezisBlurViewSdk31Plus"
      tint="dark"
      intensity={60}
      style={[styles.header, { paddingTop: insets.top + 8 }]}
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
    >
      <View style={styles.compactRow}>
        {back ? (
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back">
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
        ) : (left ?? <Logo height={18} />)}
        <Text style={styles.brand} numberOfLines={1} accessibilityRole="header">{crumb}</Text>
        {right}
      </View>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  glow: { ...StyleSheet.absoluteFill, backgroundImage: `radial-gradient(ellipse 120% 45% at 50% 0%, ${colors.raised} 0%, ${colors.bg} 100%)` },
  content: { paddingHorizontal: space.gutter, gap: space.gap },
  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.gutter, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, overflow: 'hidden' },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  brand: { flex: 1, fontFamily: fonts.monoMedium, fontSize: 12, letterSpacing: 1.7, color: colors.text },
  // Tiled noise at low opacity; adjust here if it's too visible on the phone.
  grain: { ...StyleSheet.absoluteFill, pointerEvents: 'none', opacity: 0.06 },
  grainImage: { width: '100%', height: '100%' },
});
