import type { ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { useStyles, useTheme } from '../prefs';
import { daysToPlanet, PLANETS, streakLabel } from '../rules/streak';
import { fonts, type Theme } from '../theme';
import { Label, Surface } from './ui';

const EDGE = '#71717A'; // seen on both looks

// In PLANETS' order: radius, the lit and shaded greys, and markings cut to the disc. Imagined, and the same in both looks.
const LOOKS: { r: number; lit: string; shade: string; marks: ReactElement }[] = [
  {
    // Kepler-22b: wide cloud belts
    r: 13, lit: '#FAFAFA', shade: '#71717A',
    marks: (
      <>
        <Path d="M -15 -3 Q 0 3 15 -3 V 2 Q 0 8 -15 2 Z" fillOpacity={0.2} />
        <Path d="M -15 -9 Q 0 -4 15 -9" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={2} fill="none" />
      </>
    ),
  },
  {
    // Kepler-186f: craters
    r: 10, lit: '#D4D4D8', shade: '#3F3F46',
    marks: (
      <>
        <Circle cx={-3} cy={2} r={3} fillOpacity={0.3} />
        <Circle cx={4} cy={-3} r={2} fillOpacity={0.28} />
        <Circle cx={3} cy={5} r={1.5} fillOpacity={0.28} />
      </>
    ),
  },
  {
    // Kepler-16b: thin stripes, and a ring (see PlanetArt)
    r: 11, lit: '#F4F4F5', shade: '#52525B',
    marks: <Path d="M -12 -5 H 12 M -12 0 H 12 M -12 5 H 12" stroke="#000000" strokeOpacity={0.16} strokeWidth={2.4} />,
  },
  {
    // Kepler-37b: tiny and dented
    r: 6, lit: '#A1A1AA', shade: '#27272A',
    marks: (
      <>
        <Circle cx={1.5} cy={-1.5} r={2} fillOpacity={0.45} />
        <Circle cx={-2.5} cy={2.5} r={1.2} fillOpacity={0.45} />
      </>
    ),
  },
  {
    // Kepler-78b: dark, with glowing cracks
    r: 11, lit: '#52525B', shade: '#18181B',
    marks: <Path d="M -11 -4 L -5 -2 L -2 -6 L 3 -3 L 5 -10 M -2 -6 L -3 -11 M -5 -2 L -4 4 L 1 6 L 2 11 M 1 6 L 6 3 L 11 4 M 3 -3 L 6 3 M -4 4 L -9 7" fill="none" stroke="#F4F4F5" strokeWidth={1} strokeLinejoin="round" />,
  },
  {
    // Kepler-7b: a pale giant, cloudy in the west
    r: 17, lit: '#E4E4E7', shade: '#71717A',
    marks: (
      <>
        <Path d="M -18 -8 Q -8 -14 -3 -8 Q 1 -5 -4 -4 Q -10 -3 -18 -5 Z M -18 1 Q -9 -3 -2 1 Q 4 3 -3 5 Q -10 7 -18 5 Z M -16 10 Q -8 6 -1 10 Q 2 12 -3 13 Q -9 14 -14 13 Z" fill="#FFFFFF" />
        <Path d="M 5 -11 Q 11 -9 17 -10 M 8 -1 Q 13 1 18 0 M 6 9 Q 11 10 15 8" fill="none" stroke="#000000" strokeOpacity={0.16} strokeWidth={1.6} strokeLinecap="round" />
      </>
    ),
  },
  {
    // Kepler-452b: land and sea
    r: 14, lit: '#E4E4E7', shade: '#52525B',
    marks: <Path d="M -10 -9 Q -4 -13 1 -9 Q 2 -5 -2 -4 Q -3 1 -7 0 Q -12 -3 -10 -9 Z M 3 -1 Q 8 -4 12 -1 Q 13 5 9 9 Q 5 10 5 5 Q 1 3 3 -1 Z M -8 6 Q -4 4 -2 8 Q -4 12 -7 10 Z" fill="#27272A" fillOpacity={0.75} />,
  },
  {
    // Kepler-90i: half day, half night
    r: 9, lit: '#FAFAFA', shade: '#D4D4D8',
    marks: <Path d="M 2 -10 Q -5 0 2 10 H 10 V -10 Z" fill="#27272A" />,
  },
  {
    // Kepler-10b: bright, with dark cracks
    r: 12, lit: '#F4F4F5', shade: '#A1A1AA',
    marks: <Path d="M -12 2 L -5 0 L -1 4 L 5 1 L 12 5 M -5 0 L -6 -6 L -2 -12 M -1 4 L -3 12 M 5 1 L 4 -5 L 9 -9" fill="none" stroke="#3F3F46" strokeWidth={1.3} strokeLinejoin="round" />,
  },
  {
    // Kepler-62f: ice at both poles
    r: 12, lit: '#A1A1AA', shade: '#3F3F46',
    marks: <Path d="M -12 -7 Q -6 -4 -2 -6 Q 3 -8 6 -5 Q 9 -5 12 -8 V -13 H -12 Z M -12 9 Q -5 6 0 8 Q 5 6 12 9 V 13 H -12 Z" fill="#FAFAFA" />,
  },
  {
    // Kepler-444b: old, with one huge crater
    r: 9, lit: '#D4D4D8', shade: '#52525B',
    marks: (
      <>
        <Circle cx={1} cy={1} r={5} fill="none" stroke="#27272A" strokeOpacity={0.7} strokeWidth={1.4} />
        <Circle cx={1} cy={1} r={2} fill="#27272A" fillOpacity={0.7} />
      </>
    ),
  },
  {
    // Kepler-1649c: dark, with slanted bands
    r: 12, lit: '#71717A', shade: '#18181B',
    marks: <Path d="M -14 4 L 6 -14 M -13 13 L 14 -10 M -4 15 L 15 -1" fill="none" stroke="#D4D4D8" strokeOpacity={0.75} strokeWidth={2.4} />,
  },
];

/** Planet `index`, an index into PLANETS: shapes centred on 0,0, at most 18 in radius. */
export function PlanetArt({ index }: { index: number }): ReactElement {
  const { r, lit, shade, marks } = LOOKS[index];
  const id = `planet${index}`;
  const ring = (d: string) => index === 2 && <Path d={d} fill="none" stroke="#A1A1AA" strokeWidth={2} transform="rotate(-16)" />;
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx={0.32} cy={0.28} r={0.85}>
          <Stop offset={0} stopColor={lit} />
          <Stop offset={1} stopColor={shade} />
        </RadialGradient>
        <ClipPath id={`${id}disc`}>
          <Circle r={r} />
        </ClipPath>
      </Defs>
      {ring('M -17 0 A 17 4.5 0 0 1 17 0')}
      <Circle r={r} fill={`url(#${id})`} />
      <G clipPath={`url(#${id}disc)`}>{marks}</G>
      <Circle r={r} fill="none" stroke={EDGE} strokeWidth={1} />
      {ring('M -17 0 A 17 4.5 0 0 0 17 0')}
    </>
  );
}

/** A planet on its own, `size` points square. */
export function Planet({ index, size }: { index: number; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="-21 -21 42 42" aria-hidden>
      <PlanetArt index={index} />
    </Svg>
  );
}

/** Your planets: each one found, then when the next one comes. */
export function PlanetList({ planets, days }: { planets: number; days: number }) {
  const t = useTheme();
  return (
    <Surface>
      <Label>Your planets</Label>
      {PLANETS.slice(0, planets).map(({ name, fact }, i) => (
        <Row key={name} title={name} line={fact} first={i === 0}>
          <Planet index={i} size={42} />
        </Row>
      ))}
      {planets < PLANETS.length && (
        <Row title="Next planet" line={`In ${streakLabel(daysToPlanet(days))}`} first={planets === 0}>
          <Svg width={42} height={42} viewBox="-21 -21 42 42" aria-hidden>
            <Circle r={14} fill="none" stroke={t.colors.faint} strokeWidth={1.5} strokeDasharray="4 4" />
          </Svg>
        </Row>
      )}
    </Surface>
  );
}

function Row({ title, line, first, children }: { title: string; line: string; first: boolean; children: ReactElement }) {
  const t = useTheme();
  const styles = useStyles(makeStyles);
  return (
    // One thing to TalkBack: the name with its line.
    <View accessible style={[styles.row, !first && styles.divider]}>
      {children}
      <View style={styles.words}>
        <Text style={[t.type.body, styles.name]}>{title}</Text>
        <Text style={[t.type.bodySmall, styles.line]}>{line}</Text>
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.colors.line },
  words: { flex: 1 },
  name: { fontFamily: fonts.medium },
  line: { fontSize: 13 },
});
