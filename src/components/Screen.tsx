import { BlurTargetView, BlurView } from 'expo-blur';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ArrowLeft, Bell, ChevronRight, Settings, X } from 'lucide-react-native';
import { type RefObject, useCallback, useContext, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Extrapolation, interpolate, type SharedValue, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { loadAlerts } from '../db/alerts';
import type { Alert } from '../rules/alerts';
import { fonts, radii, space, type Theme } from '../theme';
import { useAmounts, useStyles, useTheme } from '../prefs';
import { Logo } from './Logo';
import { TabBarContext } from './TabBar';
import { Label, Tile, PRESSED } from './ui';

/**
 * A main screen (`title`): the fixed bar (logo, KEPLER, gear, bell), then a screen header that scrolls with the
 * content: an optional `← {back}` link, the title and `right`.
 * A form (`crumb`): one compact row: a back arrow (`back`), `left` (e.g. a close button) or the logo, then the crumb.
 * No gear or bell there, so a stray tap can't throw away what you typed.
 */
type Header = { title: string; back?: string; right?: React.ReactNode } | { crumb: string; back?: boolean; left?: React.ReactNode };

/**
 * A themed screen: glow background, scrolling content under a glass header, and the grain on top.
 * `overlay` floats over the content (e.g. a Save pill); `bottom` is extra room it needs at the end of the scroll.
 */
export function Screen({ header, children, overlay, bottom = 0 }: { header: Header; children: React.ReactNode; overlay?: React.ReactNode; bottom?: number }) {
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const target = useRef<React.ComponentRef<typeof View>>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrollY.set(e.contentOffset.y));
  // Inside the tabs: leave room for the floating bar, and let it blur this screen while it's focused.
  const tabBar = useContext(TabBarContext);
  const { setBlurTarget } = tabBar;
  useFocusEffect(useCallback(() => setBlurTarget(target), [setBlurTarget]));
  return (
    <View style={styles.root}>
      {/* The BlurView must sit outside the view it blurs, so the header comes after the target. */}
      <BlurTargetView ref={target} style={styles.root}>
        <View style={styles.glow} />
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingTop: headerHeight + space.gutter, paddingBottom: Math.max(tabBar.space, insets.bottom + 32) + bottom }]}
        >
          {'title' in header && <ScreenHeader {...header} />}
          {children}
        </Animated.ScrollView>
      </BlurTargetView>
      <GlassHeader header={header} target={target} onHeight={setHeaderHeight} scrollY={scrollY} />
      {overlay}
      {/* The wrapper lets taps through: Android's Image ignores pointerEvents, a View honours it. */}
      <View style={styles.grain}>
        <Image source={require('../../assets/grain.png')} resizeMode="repeat" style={styles.grainImage} accessible={false} />
      </View>
    </View>
  );
}

/** Scroll distance over which the frosted band fades in. */
const BAND_IN = 24;

/**
 * The header. At the top of a screen it blends into the page; as content scrolls under it, the frosted band and hairline
 * fade in, following the finger (no timed animation). Below Android 12 the blur falls back to a tint.
 */
function GlassHeader({ header, target, onHeight, scrollY }: { header: Header; target: RefObject<React.ComponentRef<typeof View> | null>; onHeight: (h: number) => void; scrollY: SharedValue<number> }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const band = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [0, BAND_IN], [0, 1], Extrapolation.CLAMP) }));
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]} onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
      <Animated.View style={[styles.band, band]}>
        <BlurView blurTarget={target} blurMethod="dimezisBlurViewSdk31Plus" tint={t.scheme} intensity={60} style={StyleSheet.absoluteFill} />
      </Animated.View>
      {'title' in header ? (
        <View style={styles.compactRow}>
          <Logo height={18} />
          <Text style={styles.brand} numberOfLines={1}>KEPLER</Text>
          <Pressable onPress={() => router.navigate('/settings')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Settings" style={({ pressed }) => [styles.icon, pressed && PRESSED]}>
            <Settings size={20} color={t.colors.text} />
          </Pressable>
          <BellButton />
        </View>
      ) : (
        <View style={styles.compactRow}>
          {header.back ? (
            <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => pressed && PRESSED}>
              <ArrowLeft size={22} color={t.colors.text} />
            </Pressable>
          ) : (header.left ?? <Logo height={18} />)}
          <Text style={styles.brand} numberOfLines={1} accessibilityRole="header">{header.crumb}</Text>
        </View>
      )}
    </View>
  );
}

/** The bell, with a dot while anything needs you; it opens the alerts in a card in the middle of the screen. Re-checks each time its screen comes into view, so a fixed alert's dot goes. */
function BellButton() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const { text } = useAmounts();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [open, setOpen] = useState(false);
  useFocusEffect(useCallback(() => void loadAlerts(db).then(setAlerts), [db]));
  const count = alerts.length;

  function go(href: Alert['href']) {
    setOpen(false);
    // Settings screens need the Settings list under them, so Back lands there.
    if (typeof href === 'string' && href.startsWith('/settings/')) router.navigate(href, { withAnchor: true });
    else router.navigate(href);
  }

  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel={count > 0 ? `Alerts, ${count} new` : 'Alerts'} style={({ pressed }) => [styles.icon, pressed && PRESSED]}>
        <Bell size={20} color={t.colors.text} />
        {count > 0 && <View style={styles.dot} />}
      </Pressable>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={styles.centre}>
          <Pressable style={styles.scrim} onPress={() => setOpen(false)} accessibilityLabel="Close alerts" />
          <View style={styles.card} accessibilityViewIsModal>
            <View style={styles.cardHeader}>
              <Label>ALERTS</Label>
              <Pressable onPress={() => setOpen(false)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={({ pressed }) => pressed && PRESSED}>
                <X size={20} color={t.colors.text} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.cardList}>
              {count === 0 && <Text style={t.type.body}>Nothing needs you right now.</Text>}
              {alerts.map((a) => (
                <Tile key={a.key} onPress={() => go(a.href)} accessibilityLabel={text(a.text)}>
                  <View style={styles.alertRow}>
                    <Text style={[t.type.body, styles.alertText]}>{text(a.text)}</Text>
                    <ChevronRight size={20} color={t.colors.muted} />
                  </View>
                </Tile>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

/** A main screen's own header, the first thing in its scroll: `← {back}`, then the title and `right`. */
function ScreenHeader({ title, back, right }: { title: string; back?: string; right?: React.ReactNode }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.screenHeader}>
      {back !== undefined && (
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => [styles.backLink, pressed && PRESSED]}>
          <ArrowLeft size={14} color={t.colors.muted} />
          <Text style={t.type.label}>{back}</Text>
        </Pressable>
      )}
      <View style={styles.titleRow}>
        <Text style={[t.type.title, styles.title]} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {right}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  root: { flex: 1, backgroundColor: t.colors.bg },
  glow: { ...StyleSheet.absoluteFill, backgroundImage: `radial-gradient(ellipse 120% 45% at 50% 0%, ${t.colors.raised} 0%, ${t.colors.bg} 100%)` },
  content: { paddingHorizontal: space.gutter, gap: space.gap },
  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.gutter, paddingBottom: 12 },
  band: { ...StyleSheet.absoluteFill, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.line, overflow: 'hidden' },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  // On the bell's top-right shoulder: the 20 px bell sits centred in the 44 px box.
  dot: { position: 'absolute', top: 11, right: 11, width: 8, height: 8, borderRadius: radii.pill, backgroundColor: t.colors.danger, borderWidth: 1.5, borderColor: t.colors.bg },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: t.colors.scrim },
  centre: { flex: 1, justifyContent: 'center', padding: space.gutter },
  // As tall as its alerts, up to 60% of the screen; a long list scrolls inside it.
  card: { maxHeight: '60%', gap: space.gap, padding: space.gutter, backgroundColor: t.colors.surface, borderRadius: radii.hero, borderWidth: StyleSheet.hairlineWidth, borderColor: t.colors.line },
  cardList: { gap: space.gap },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  alertText: { flex: 1 },
  screenHeader: { gap: 12, paddingBottom: 6 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  title: { flex: 1 },
  brand: { flex: 1, fontFamily: fonts.monoMedium, fontSize: 12, letterSpacing: 1.7, color: t.colors.text },
  // Tiled noise at low opacity; adjust here if it's too visible on the phone.
  grain: { ...StyleSheet.absoluteFill, pointerEvents: 'none', opacity: 0.06 },
  grainImage: { width: '100%', height: '100%' },
});
