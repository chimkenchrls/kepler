import Svg, { Circle, G, Path } from 'react-native-svg';

import { useTheme } from '../prefs';

/**
 * The Kepler mark (assets/logo.svg) redrawn for small sizes: the same orbit, sun and planet, with a heavier
 * ring and bigger dots so it reads at header size. `height` is in points; it's 5:4 wide.
 */
export function Logo({ height = 18, color }: { height?: number; color?: string }) {
  const t = useTheme();
  color ??= t.colors.text;
  return (
    <Svg width={(height * 700) / 560} height={height} viewBox="-350 -280 700 560" accessibilityLabel="Kepler">
      {/*
        The orbit as an open arc that stops either side of the planet, as in the app icon. Not a mask: react-native-svg on
        Android got the rotated mask's area wrong and hid half the ring. The ends are where the ring meets a 110-unit circle
        round the planet (16° to 64° of the ellipse are left out).
      */}
      <G transform="rotate(-24)">
        <Path d="M 139.5 193.5 A 320 215 0 1 1 307.6 59.2" fill="none" stroke={color} strokeWidth={48} />
      </G>
      <Circle cx={-217} cy={96} r={76} fill={color} />
      <Circle cx={276} cy={35} r={66} fill={color} />
    </Svg>
  );
}
