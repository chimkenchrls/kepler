import { THEMES } from './theme';

// WCAG 2 relative luminance and contrast ratio, for #RRGGBB colours.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(Object.values(THEMES))('$scheme look', ({ colors }) => {
  test.each(['text', 'muted', 'danger'] as const)('%s keeps 4.5:1 on bg and surface', (key) => {
    expect(contrast(colors[key], colors.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors[key], colors.surface)).toBeGreaterThanOrEqual(4.5);
  });
});
