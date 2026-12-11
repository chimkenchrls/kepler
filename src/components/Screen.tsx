import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ArrowLeft, Bell, ChevronRight, Settings, X } from 'lucide-react-native';
import { useCallback, useContext, useState, type Ref } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Orbi } from './Orbi';
import { loadAlerts } from '../db/alerts';
import { checkForUpdate } from '../db/update';
import type { Alert } from '../rules/alerts';
import { fonts, radii, space, type Theme } from '../theme';
import { useAmounts, useStyles, useTheme } from '../prefs';
import { useReload } from '../useReload';
import { Logo } from './Logo';
import { TabBarContext } from './TabBar';
import { Label, Tile, PRESSED } from './ui';

/**
 * A main screen (`title`): the fixed bar (logo, KEPLER, gear, bell), then a screen header that scrolls with the
 * content: an optional `← {back}` link, the title and `right`.
 * A form (`crumb`): one compact row: a back arrow (`back`), `left` (e.g. a close button) or the logo, then the crumb.
 * No gear or bell there, so a stray tap can't throw away what you typed.
 */
type Header = { title: string; back?: string; kicker?: string; kickerRight?: React.ReactNode; right?: React.ReactNode } | { crumb: string; back?: boolean; left?: React.ReactNode };

/**
 * A themed screen: glow background, scrolling content under a solid top bar, and the grain on top.
 * `overlay` floats over the content (e.g. a Save pill); `bottom` is extra room it needs at the end of the scroll.
 * `orbiRef` is the top bar's Orbi icon.
 */
export function Screen({ header, children, overlay, bottom = 0, scrollRef, orbiRef }: { header: Header; children: React.ReactNode; overlay?: React.ReactNode; bottom?: number; scrollRef?: Ref<ScrollViewInstance>; orbiRef?: Ref<ViewInstance> }) {
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(0);
  // Inside the tabs: leave room for the floating bar.
  const tabBar = useContext(TabBarContext);
  return (
    <View style={styles.root}>
      {/* The glow starts under the top bar, so its brightest part shows. */}
      <View style={styles.root}>
        <View style={[styles.glow, { top: headerHeight }]} />
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingTop: headerHeight + space.gutter, paddingBottom: Math.max(tabBar.space, insets.bottom + 32) + bottom }]}
        >
          {'title' in header && <ScreenHeader {...header} />}
          {children}
        </ScrollView>
      </View>
      <TopBar header={header} onHeight={setHeaderHeight} orbiRef={orbiRef} />
      {overlay}
      {/* The wrapper lets taps through: Android's Image ignores pointerEvents, a View honours it. */}
      <View style={styles.grain}>
        <Image source={require('../../assets/grain.png')} resizeMode="repeat" style={styles.grainImage} accessible={false} />
      </View>
    </View>
  );
}

/**
 * The top bar: solid page colour with a hairline under it, so content scrolls under it cleanly (changed 2026-12-05:
 * the frosted glass read as a grey slab, lighter than the cards in Dark).
 */
function TopBar({ header, onHeight, orbiRef }: { header: Header; onHeight: (h: number) => void; orbiRef?: Ref<ViewInstance> }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]} onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
      {'title' in header ? (
        <View style={styles.compactRow}>
          <Logo height={18} />
          <Text style={styles.brand} numberOfLines={1}>KEPLER</Text>
          <Pressable ref={orbiRef} onPress={() => router.navigate('/orbi')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Talk to Orbi" style={({ pressed }) => [styles.icon, pressed && PRESSED]}>
            <Orbi size={22} still />
          </Pressable>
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

/** The bell, with a dot while anything needs you; it opens the alerts in a card in the middle of the screen. Re-checks each time its screen comes into view or Kepler is reopened, so a fixed alert's dot goes. */
function BellButton() {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const db = useSQLiteContext();
  const { text } = useAmounts();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [open, setOpen] = useState(false);
  useReload(useCallback(() => {
    const load = () => loadAlerts(db).then(setAlerts);
    void load();
    // In the background, so the other alerts show at once; the update alert joins when the check lands.
    void checkForUpdate(db).then(load);
  }, [db]));
  const count = alerts.length;

  function go(href: Alert['href']) {
    setOpen(false);
    if (typeof href === 'string' && href.startsWith('https://')) return void Linking.openURL(href);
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

/** A main screen's own header, the first thing in its scroll: `← {back}` or a `kicker` label, then the title and `right`. */
function ScreenHeader({ title, back, kicker, kickerRight, right }: { title: string; back?: string; kicker?: string; kickerRight?: React.ReactNode; right?: React.ReactNode }) {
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
      {kicker !== undefined && (
        <View style={styles.kickerRow}>
          <Text style={t.type.label}>{kicker}</Text>
          {kickerRight}
        </View>
      )}
      <View style={styles.titleRow}>
        {/* A title too long for one line shrinks to fit instead of being cut off. */}
        <Text style={[t.type.title, styles.title]} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">{title}</Text>
        {right}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  root: { flex: 1, backgroundColor: t.colors.bg },
  glow: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundImage: `radial-gradient(ellipse 120% 45% at 50% 0%, ${t.colors.raised} 0%, ${t.colors.bg} 100%)` },
  content: { paddingHorizontal: space.gutter, gap: space.gap },
  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.gutter, paddingBottom: 12, backgroundColor: t.colors.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.line },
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
  kickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  title: { flex: 1 },
  brand: { flex: 1, fontFamily: fonts.monoMedium, fontSize: 12, letterSpacing: 1.7, color: t.colors.text },
  // Tiled noise at low opacity; adjust here if it's too visible on the phone.
  grain: { ...StyleSheet.absoluteFill, pointerEvents: 'none', opacity: 0.06 },
  grainImage: { width: '100%', height: '100%' },
});
