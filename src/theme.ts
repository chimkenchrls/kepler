/** Kepler's one source of colours, type, radii and spacing (docs/superpowers/specs/2026-11-29-monochrome-redesign-design.md). Dark only. */

export const colors = {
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

export const fonts = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
  mono: 'GeistMono_400Regular',
  monoMedium: 'GeistMono_500Medium',
};

// Headings and big amounts are tightly spaced: about −0.05em.
const heading = (fontSize: number) => ({ fontFamily: fonts.semibold, fontSize, letterSpacing: -0.05 * fontSize, color: colors.text });

export const type = {
  entryAmount: heading(80),
  heroAmount: heading(64),
  budgetAmount: heading(52),
  title: heading(34),
  body: { fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  bodySmall: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  label: { fontFamily: fonts.monoMedium, fontSize: 11, letterSpacing: 0.88, textTransform: 'uppercase' as const, color: colors.muted },
  mono: { fontFamily: fonts.mono, fontSize: 14, fontVariant: ['tabular-nums' as const], color: colors.text },
};

// Hero tiles: a soft light from the top-right corner over a diagonal charcoal fade. The light sits behind the
// corner Tag (light text); grey labels stay on the darker top-left, so text keeps 4.5:1.
export const heroBackground =
  'radial-gradient(circle at 100% 0%, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 55%), ' +
  `linear-gradient(160deg, ${colors.track} 0%, ${colors.raised} 40%, ${colors.surface} 100%)`;

// Only floating things (the tab bar, the Save pill) cast a shadow.
export const shadow = '0 8px 24px rgba(0,0,0,0.45)';

export const radii = { hero: 22, card: 18, small: 14, pill: 999 };

export const space = { gutter: 16, gap: 10, pad: 16, heroPad: 20 };
