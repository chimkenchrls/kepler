import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, Keyframe, useReducedMotion } from 'react-native-reanimated';

import type { News } from '../db/streak';
import { useStyles, useTheme } from '../prefs';
import { OUTFITS, streakLabel } from '../rules/streak';
import { space, type Theme } from '../theme';
import { Orbi } from './Orbi';

const SHOW_MS = 1700;
// Up past its place, then down into it.
const POP = new Keyframe({
  0: { transform: [{ translateY: 30 }, { scale: 0.7 }] },
  60: { transform: [{ translateY: -14 }, { scale: 1.04 }], easing: Easing.out(Easing.cubic) },
  100: { transform: [{ translateY: 0 }, { scale: 1 }], easing: Easing.out(Easing.cubic) },
}).duration(600);

/** Orbi celebrating over Home: the day's streak, and an outfit it won. Ends by itself, or sooner with a tap. Wrap `onDone` in useCallback. */
export function Celebration({ news, visible, onDone }: { news: News; visible: boolean; onDone: () => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const still = useReducedMotion();
  const ended = useRef<News | null>(null);

  const outfit = OUTFITS.find((o) => o.key === news.outfit);
  const won = outfit && `Orbi got ${outfit.won}!`;
  const [title, line] = news.cheer ? [`${streakLabel(news.days)}!`, won ?? 'See you tomorrow.'] : [won, undefined];
  const words = [title, line].filter(Boolean).join(' ');

  const end = useCallback(() => {
    if (ended.current === news) return;
    ended.current = news;
    onDone();
  }, [news, onDone]);

  useEffect(() => {
    if (visible && words) AccessibilityInfo.announceForAccessibility(words);
  }, [visible, words]);

  useEffect(() => {
    if (!visible) return;
    if (!words) return end();
    const timer = setTimeout(end, SHOW_MS);
    return () => clearTimeout(timer);
  }, [visible, words, end]);

  return (
    <Modal visible={visible && words !== ''} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={end}>
      <View style={styles.cover} />
      <Pressable onPress={end} style={styles.fill} accessibilityRole="button" accessibilityLabel={words}>
        <Animated.View entering={still ? undefined : POP} style={styles.orbi}>
          <Orbi mood="celebrating" size={130} outfit={news.outfit ?? undefined} />
        </Animated.View>
        <Text style={[t.type.title, styles.centred]}>{title}</Text>
        {line && <Text style={[t.type.bodySmall, styles.centred]}>{line}</Text>}
      </Pressable>
    </Modal>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  // Nearly the page colour, so Home only just shows through and the words stay readable in both looks.
  cover: { ...StyleSheet.absoluteFill, backgroundColor: t.colors.bg, opacity: 0.9 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, padding: space.gutter },
  orbi: { marginBottom: 18 },
  centred: { textAlign: 'center' },
});
