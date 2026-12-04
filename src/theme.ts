/** Kepler's one source of colours, type, radii and spacing (docs/superpowers/specs/2026-11-29-monochrome-redesign-design.md). Dark and light looks. */
import type { Scheme } from './rules/prefs';

const dark = {
  bg: '#09090B',
  surface: '#111113',
  raised: '#18181B',
  track: '#27272A',
  text: '#F4F4F5',
  muted: '#A1A1AA',
  faint: '#71717A',
  decor: '#52525B',
  line: 'rgba(255,255,255,0.08)',
  lineStrong: 'rgba(255,255,255,0.16)',
  highlight: 'rgba(255,255,255,0.06)',
  danger: '#F87171',
  dangerBg: 'rgba(248,113,113,0.12)',
  scrim: 'rgba(0,0,0,0.6)', // dims the screen behind a panel
};

export type Palette = typeof dark;

// The dark greys mirrored: cards step darker than the page, not lighter.
const light: Palette = {
  bg: '#FAFAFA',
  surface: '#F4F4F5',
  raised: '#EDEDEF',
  track: '#E4E4E7',
  text: '#18181B',
  muted: '#52525B',
  faint: '#71717A',
  decor: '#A1A1AA',
  line: 'rgba(0,0,0,0.08)',
  lineStrong: 'rgba(0,0,0,0.16)',
  highlight: 'rgba(0,0,0,0.04)',
  danger: '#B91C1C',
  dangerBg: 'rgba(185,28,28,0.10)',
  scrim: 'rgba(0,0,0,0.4)',
};

export const fonts = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
  mono: 'GeistMono_400Regular',
  monoMedium: 'GeistMono_500Medium',
};

function makeType(colors: Palette) {
  // Headings and big amounts are tightly spaced: about −0.05em.
  const heading = (fontSize: number) => ({ fontFamily: fonts.semibold, fontSize, letterSpacing: -0.05 * fontSize, color: colors.text });
  return {
    entryAmount: heading(80),
    heroAmount: heading(64),
    budgetAmount: heading(52),
    title: heading(34),
    body: { fontFamily: fonts.regular, fontSize: 16, color: colors.text },
    bodySmall: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
    label: { fontFamily: fonts.monoMedium, fontSize: 11, letterSpacing: 0.88, textTransform: 'uppercase' as const, color: colors.muted },
    mono: { fontFamily: fonts.mono, fontSize: 14, fontVariant: ['tabular-nums' as const], color: colors.text },
  };
}

export type TypeScale = ReturnType<typeof makeType>;
export type Theme = { scheme: Scheme; colors: Palette; type: TypeScale; heroBackground: string; shadow: string };

function makeTheme(scheme: Scheme): Theme {
  const colors = scheme === 'dark' ? dark : light;
  return {
    scheme,
    colors,
    type: makeType(colors),
    // Hero tiles: a soft light from the top-right corner over a diagonal fade. The light sits behind the corner Tag;
    // grey labels stay on the other end, so text keeps 4.5:1.
    heroBackground:
      `radial-gradient(circle at 100% 0%, rgba(255,255,255,${scheme === 'dark' ? '0.10' : '0.70'}) 0%, rgba(255,255,255,0) 55%), ` +
      `linear-gradient(160deg, ${colors.track} 0%, ${colors.raised} 40%, ${colors.surface} 100%)`,
    // Only floating things (the tab bar, the Save pill) cast a shadow.
    shadow: `0 8px 24px rgba(0,0,0,${scheme === 'dark' ? '0.45' : '0.12'})`,
  };
}

export const THEMES: Record<Scheme, Theme> = { dark: makeTheme('dark'), light: makeTheme('light') };

// shortcut: static dark exports keep unconverted screens compiling; Task 2 moves them to useTheme and deletes these.
export const { colors, type, heroBackground, shadow } = THEMES.dark;

export const radii = { hero: 22, card: 18, small: 14, pill: 999 };

export const space = { gutter: 16, gap: 10, pad: 16, heroPad: 20 };
