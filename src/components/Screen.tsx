import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BlurTargetView, BlurView } from 'expo-blur';
import { router, useFocusEffect } from 'expo-router';
import { type RefObject, useCallback, useContext, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space, type } from '../theme';
import { TabBarContext } from './TabBar';

type Header = { crumb: string; title: string; back?: boolean; right?: React.ReactNode };

/** A themed screen: glow background, scrolling content under a glass header, and the grain on top. */
export function Screen({ header, children }: { header: Header; children: React.ReactNode }) {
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
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: headerHeight + space.gutter, paddingBottom: Math.max(tabBar.space, insets.bottom + 32) }]}>
          {children}
        </ScrollView>
      </BlurTargetView>
      <GlassHeader {...header} target={target} onHeight={setHeaderHeight} />
      <Image source={require('../../assets/grain.png')} resizeMode="repeat" style={styles.grain} accessible={false} />
    </View>
  );
}

/** The frosted header: mono breadcrumb, title and an optional right side. Below Android 12 the blur falls back to a tint. */
function GlassHeader({ crumb, title, back, right, target, onHeight }: Header & { target: RefObject<React.ComponentRef<typeof View> | null>; onHeight: (h: number) => void }) {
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
      <View style={styles.headerRow}>
        {back && (
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
            <MaterialIcons name="arrow-back" size={22} color={colors.text} />
          </Pressable>
        )}
        <View style={styles.headerText}>
          <Text style={type.label}>{crumb}</Text>
          <Text style={type.title} numberOfLines={1}>{title}</Text>
        </View>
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
  headerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  headerText: { flex: 1, gap: 2 },
  back: { paddingBottom: 8 },
  // Tiled noise at low opacity; adjust here if it's too visible on the phone.
  grain: { ...StyleSheet.absoluteFill, pointerEvents: 'none', width: '100%', height: '100%', opacity: 0.06 },
});
