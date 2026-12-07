import Svg, { Circle, G, Path } from 'react-native-svg';

import { useTheme } from '../prefs';

// The whole orbit, thick by the sun and thin on the far side: one ellipse cut out of another. Filled with fillRule="evenodd",
// inside the mark's -24° tilt. For the marks whose planet moves (Intro, Spinner).
export const RING = 'M 352 0 A 352 290 0 1 1 -352 0 A 352 290 0 1 1 352 0 Z M 320 0 A 280 232 0 1 1 -240 0 A 280 232 0 1 1 320 0 Z';
export const SUN = { cx: -107.8, cy: 48, r: 92 };
export const PLANET_R = 82;
export const GAP_R = 118; // the gap in the ring round the planet

/** The Kepler mark (assets/logo.svg). `height` is in points. */
export function Logo({ height = 18, color }: { height?: number; color?: string }) {
  const t = useTheme();
  color ??= t.colors.text;
  return (
    <Svg width={(height * 746) / 610} height={height} viewBox="-345 -305 746 610" accessibilityLabel="Kepler">
      {/* The orbit stops either side of the planet. Not a mask: react-native-svg on Android got the rotated mask's area wrong and hid half the ring. */}
      <G transform="rotate(-24)">
        <Path d="M 306.9 142.1 A 352 290 0 1 1 334.3 -90.7 A 118 118 0 0 0 300.2 -85.7 A 280 232 0 1 0 273.3 128.3 A 118 118 0 0 0 306.9 142.1 Z" fill={color} />
        <Circle cx={334.3} cy={27.3} r={PLANET_R} fill={color} />
      </G>
      <Circle {...SUN} fill={color} />
    </Svg>
  );
}
