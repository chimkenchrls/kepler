import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, Keyframe, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';

import type { News } from '../db/streak';
import { useStyles, useTheme } from '../prefs';
import { OUTFITS, PLANETS, streakLabel } from '../rules/streak';
import { radii, space, type Theme } from '../theme';
import { Orbi } from './Orbi';
import { PlanetArt } from './Planet';
import { Label, Pill, Surface } from './ui';

const SHOW_MS = 1700;
// Up past its place, then down into it.
const POP = new Keyframe({
  0: { transform: [{ translateY: 30 }, { scale: 0.7 }] },
  60: { transform: [{ translateY: -14 }, { scale: 1.04 }], easing: Easing.out(Easing.cubic) },
  100: { transform: [{ translateY: 0 }, { scale: 1 }], easing: Easing.out(Easing.cubic) },
}).duration(600);

/**
 * Orbi celebrating over Home: the day's streak, and an outfit it won, for a moment or until a tap. Then the planet
 * found, if any, until its button or Back. Wrap `onDone` in useCallback.
 */
export function Celebration({ news, visible, onDone }: { news: News; visible: boolean; onDone: () => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const still = useReducedMotion();
  const [cheered, setCheered] = useState<News | null>(null);
  const ended = useRef<News | null>(null);

  const outfit = OUTFITS.find((o) => o.key === news.outfit);
  const won = outfit && `Orbi got ${outfit.won}!`;
  const [title, line] = news.cheer ? [`${streakLabel(news.days)}!`, won ?? 'See you tomorrow.'] : [won, undefined];
  const cheer = [title, line].filter(Boolean).join(' ');
  const card = !cheer || cheered === news ? news.planet : null; // the planet whose card is up
  const words = card === null ? cheer : `You discovered a planet: ${PLANETS[card].name}. ${PLANETS[card].fact}`;

  const end = useCallback(() => {
    if (ended.current === news) return;
    ended.current = news;
    onDone();
  }, [news, onDone]);

  const next = useCallback(() => {
    if (news.planet !== null && card === null) setCheered(news);
    else end();
  }, [news, card, end]);

  useEffect(() => {
    if (visible && words) AccessibilityInfo.announceForAccessibility(words);
  }, [visible, words]);

  useEffect(() => {
    if (!visible || card !== null) return;
    if (!words) return end();
    const timer = setTimeout(next, SHOW_MS);
    return () => clearTimeout(timer);
  }, [visible, card, words, end, next]);

  return (
    <Modal visible={visible && words !== ''} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={next}>
      <View style={[styles.cover, card !== null && styles.scrim]} />
      {card !== null ? (
        <PlanetCard index={card} onAdd={end} />
      ) : (
        <Pressable onPress={next} style={styles.fill} accessibilityRole="button" accessibilityLabel={words}>
          <Animated.View entering={still ? undefined : POP} style={styles.orbi}>
            <Orbi mood="celebrating" size={130} outfit={news.outfit ?? undefined} />
          </Animated.View>
          <Text style={[t.type.title, styles.centred]}>{title}</Text>
          {line && <Text style={[t.type.bodySmall, styles.centred]}>{line}</Text>}
        </Pressable>
      )}
    </Modal>
  );
}

function PlanetCard({ index, onAdd }: { index: number; onAdd: () => void }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  const { name, fact } = PLANETS[index];
  return (
    // Scrolls when large text makes the card taller than the phone.
    <ScrollView contentContainerStyle={styles.scroll}>
      <Surface style={styles.card}>
        <Label>You discovered a planet</Label>
        <Svg width={200} height={170} viewBox="-100 -85 200 170" aria-hidden>
          {name === 'Kepler-16b' && (
            <>
              <Circle cx={-72} cy={-58} r={11} fill={t.colors.text} />
              <Circle cx={-52} cy={-68} r={6} fill={t.colors.muted} />
            </>
          )}
          <G scale={3.3}>
            <PlanetArt index={index} />
          </G>
        </Svg>
        <Text style={[t.type.title, styles.centred]} numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">{name}</Text>
        <Text style={[t.type.bodySmall, styles.centred]}>{fact}</Text>
        <View style={styles.add}>
          <Pill label="Add to my planets" onPress={onAdd} />
        </View>
      </Surface>
    </ScrollView>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  // Nearly the page colour, so Home only just shows through and the words stay readable in both looks.
  cover: { ...StyleSheet.absoluteFill, backgroundColor: t.colors.bg, opacity: 0.9 },
  scrim: { backgroundColor: t.colors.scrim, opacity: 1 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, padding: space.gutter },
  orbi: { marginBottom: 18 },
  centred: { textAlign: 'center' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: space.gutter, paddingVertical: 48 },
  card: { alignItems: 'center', gap: 10, padding: space.heroPad, paddingTop: 24, borderRadius: radii.hero },
  add: { alignSelf: 'stretch', marginTop: 12 },
});
