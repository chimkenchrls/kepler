import { useEffect, useId } from 'react';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';

import type { Mood } from '../orbi/protocol';
import { usePrefs, useTheme } from '../prefs';
import type { Outfit } from '../rules/streak';
import { OutfitArt } from './outfits';

const AnimatedG = Animated.createAnimatedComponent(G);

const INK = '#18181B';
const SPARKLE = '#F4F4F5';
const ARC = { fill: 'none', stroke: INK, strokeWidth: 3.6, strokeLinecap: 'round' } as const;
const BROW = { fill: 'none', stroke: INK, strokeWidth: 3, strokeLinecap: 'round' } as const;
const SPARKLES = [
  'M 30 31 Q 30 40 39 40 Q 30 40 30 49 Q 30 40 21 40 Q 30 40 30 31 Z',
  'M 172 39 Q 172 46 179 46 Q 172 46 172 53 Q 172 46 165 46 Q 172 46 172 39 Z',
  'M 176 141 Q 176 150 185 150 Q 176 150 176 159 Q 176 150 167 150 Q 176 150 176 141 Z',
  'M 22 134 Q 22 140 28 140 Q 22 140 22 146 Q 22 140 16 140 Q 22 140 22 134 Z',
];

/** One open eye: the dark oval plus its two highlights; (hx, hy) is the big one, (lx, ly) the small one. */
function Eye({ x, cy, ry, hx, hy, lx, ly }: { x: number; cy: number; ry: number; hx: number; hy: number; lx: number; ly: number }) {
  return (
    <>
      <Ellipse cx={x} cy={cy} rx={9} ry={ry} fill={INK} />
      <Circle cx={hx} cy={hy} r={3.6} fill="#FFFFFF" />
      <Circle cx={lx} cy={ly} r={1.6} fill="#FFFFFF" fillOpacity={0.8} />
    </>
  );
}

/** The six faces, copied from docs/superpowers/specs/2026-12-05-orbi-drawing.html. `eyes` blink; `lids` are what they blink to. */
function face(mood: Mood) {
  switch (mood) {
    case 'happy':
      return {
        eyes: (
          <>
            <Eye x={86} cy={98} ry={12} hx={89} hy={94} lx={83} ly={102} />
            <Eye x={114} cy={98} ry={12} hx={117} hy={94} lx={111} ly={102} />
          </>
        ),
        lids: <Path d="M 79 99 Q 86 104 93 99 M 107 99 Q 114 104 121 99" {...ARC} />,
        rest: <Path d="M 91 113 Q 100 122 109 113" {...ARC} />,
      };
    case 'cheeky':
      return {
        eyes: <Eye x={86} cy={98} ry={12} hx={89} hy={94} lx={83} ly={102} />,
        lids: <Path d="M 79 99 Q 86 104 93 99" {...ARC} />,
        rest: (
          <>
            <Path d="M 107 99 Q 114 92 121 99" {...ARC} />
            <Path d="M 92 114 Q 102 120 110 111" {...ARC} />
          </>
        ),
      };
    case 'thinking':
      return {
        eyes: (
          <>
            <Eye x={86} cy={98} ry={12} hx={91} hy={90} lx={85} ly={98} />
            <Eye x={114} cy={98} ry={12} hx={119} hy={90} lx={113} ly={98} />
          </>
        ),
        lids: <Path d="M 79 99 Q 86 104 93 99 M 107 99 Q 114 104 121 99" {...ARC} />,
        rest: (
          <>
            <Path d="M 94 116 L 107 113" {...ARC} />
            <Circle cx={150} cy={52} r={4} fill={SPARKLE} />
            <Circle cx={162} cy={40} r={5} fill={SPARKLE} />
            <Circle cx={177} cy={27} r={6.5} fill={SPARKLE} />
          </>
        ),
      };
    case 'celebrating':
      return {
        eyes: null,
        lids: null,
        rest: (
          <>
            <Path d="M 79 100 Q 86 91 93 100" {...ARC} />
            <Path d="M 107 100 Q 114 91 121 100" {...ARC} />
            <Path d="M 90 110 Q 100 126 110 110 Z" fill={INK} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
            <Path d="M 95 117 Q 100 113 105 117 Q 100 121 95 117 Z" fill="#A1A1AA" />
            {SPARKLES.map((d) => (
              <Path key={d} d={d} fill={SPARKLE} />
            ))}
          </>
        ),
      };
    case 'worried':
      return {
        eyes: (
          <>
            <Eye x={86} cy={99} ry={10} hx={89} hy={95} lx={83} ly={103} />
            <Eye x={114} cy={99} ry={10} hx={117} hy={95} lx={111} ly={103} />
          </>
        ),
        lids: <Path d="M 79 100 Q 86 104 93 100 M 107 100 Q 114 104 121 100" {...ARC} />,
        rest: (
          <>
            <Path d="M 77 87 L 91 82" {...BROW} />
            <Path d="M 109 82 L 123 87" {...BROW} />
            <Path d="M 92 117 Q 96 113 100 117 Q 104 121 108 117" {...BROW} />
            <Path d="M 140 66 Q 147 78 140 82 Q 133 78 140 66 Z" fill={SPARKLE} stroke="#71717A" strokeWidth={1.5} />
          </>
        ),
      };
    case 'surprised':
      return {
        eyes: (
          <>
            <Eye x={86} cy={96} ry={14} hx={89} hy={92} lx={83} ly={100} />
            <Eye x={114} cy={96} ry={14} hx={117} hy={92} lx={111} ly={100} />
          </>
        ),
        lids: <Path d="M 79 97 Q 86 102 93 97 M 107 97 Q 114 102 121 97" {...ARC} />,
        rest: (
          <>
            <Path d="M 78 80 Q 85 75 92 79" {...BROW} />
            <Path d="M 108 79 Q 115 75 122 80" {...BROW} />
            <Ellipse cx={100} cy={118} rx={5} ry={6.5} fill={INK} />
          </>
        ),
      };
  }
}

/** Orbi, the money coach: a round body with a ring, drawn the same in both looks apart from a Light outline. */
export function Orbi({ mood = 'happy', size, still = false, outfit }: { mood?: Mood; size: number; still?: boolean; outfit?: Outfit | null }) {
  const light = useTheme().scheme === 'light';
  const saved = usePrefs().outfit;
  const worn = size < 32 ? null : outfit === undefined ? saved : outfit;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduce = useReducedMotion();
  const move = !still && !reduce && size >= 32;
  const float = useSharedValue(0);
  const closed = useSharedValue(0);

  useEffect(() => {
    if (!move) return;
    float.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.ease) }), -1, true));
    closed.set(withRepeat(withSequence(withDelay(4380, withTiming(1, { duration: 0 })), withDelay(120, withTiming(0, { duration: 0 }))), -1));
    return () => {
      float.set(0);
      closed.set(0);
    };
  }, [move, float, closed]);

  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: -0.08 * size * float.get() + 0.04 * size }] }));
  const openProps = useAnimatedProps(() => ({ opacity: 1 - closed.get() }));
  const lidProps = useAnimatedProps(() => ({ opacity: closed.get() }));
  const { eyes, lids, rest } = face(mood);

  return (
    <Animated.View style={move ? bob : undefined} accessible accessibilityRole="image" accessibilityLabel="Orbi">
      <Svg width={size} height={size} viewBox={worn ? '-15 -30 230 230' : '0 0 200 200'} style={{ overflow: 'visible' }}>
        <Defs>
          <RadialGradient id={`b${id}`} cx={0.36} cy={0.3} r={0.8}>
            <Stop offset={0} stopColor="#FFFFFF" />
            <Stop offset={0.55} stopColor="#E4E4E7" />
            <Stop offset={1} stopColor="#8E8E96" />
          </RadialGradient>
          <ClipPath id={`c${id}`}>
            <Circle cx={100} cy={102} r={60} />
          </ClipPath>
        </Defs>
        <Ellipse cx={100} cy={108} rx={96} ry={22} transform="rotate(-14 100 108)" fill="none" stroke="#52525B" strokeWidth={6} />
        <Circle cx={100} cy={102} r={60} fill={`url(#b${id})`} stroke={light ? '#A1A1AA' : undefined} strokeWidth={light ? 3 : undefined} />
        <G clipPath={`url(#c${id})`}>
          <Path d="M 30 70 Q 100 58 170 70" fill="none" stroke="#000000" strokeOpacity={0.06} strokeWidth={9} />
          <Path d="M 30 136 Q 100 146 170 134" fill="none" stroke="#000000" strokeOpacity={0.07} strokeWidth={12} />
          <Circle cx={128} cy={130} r={64} fill="none" stroke="#000000" strokeOpacity={0.1} strokeWidth={22} transform="translate(14 14)" />
        </G>
        <Ellipse cx={74} cy={112} rx={8} ry={5} fill="#B4B4BC" fillOpacity={0.7} />
        <Ellipse cx={126} cy={112} rx={8} ry={5} fill="#B4B4BC" fillOpacity={0.7} />
        <AnimatedG animatedProps={openProps}>{eyes}</AnimatedG>
        <AnimatedG animatedProps={lidProps}>{lids}</AnimatedG>
        {rest}
        {worn && <OutfitArt outfit={worn} />}
        <Path d="M 6.9 131.2 A 96 22 -14 0 0 193.1 84.8" fill="none" stroke="#A1A1AA" strokeWidth={6} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}
