import Svg, { Circle, Defs, Ellipse, G, Mask, Rect } from 'react-native-svg';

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
      <Defs>
        {/* Cuts the ring around the planet, as in the app icon. */}
        <Mask id="kepler-gap">
          <Rect x={-350} y={-280} width={700} height={560} fill="#fff" />
          <Circle cx={276} cy={35} r={110} fill="#000" />
        </Mask>
      </Defs>
      <G mask="url(#kepler-gap)">
        <Ellipse rx={320} ry={215} transform="rotate(-24)" fill="none" stroke={color} strokeWidth={48} />
      </G>
      <Circle cx={-217} cy={96} r={76} fill={color} />
      <Circle cx={276} cy={35} r={66} fill={color} />
    </Svg>
  );
}
