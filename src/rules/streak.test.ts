import { addDays } from './dates';
import { nextPrize, PLANETS, streakLabel, streakOf, systemLayout, weekOf, wonOutfits } from './streak';

const T = '2026-12-11'; // a Friday
const run = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, -i));

test('the streak counts days in a row up to today, or up to yesterday until today counts', () => {
  expect(streakOf([], T)).toEqual({ days: 0, todayCounts: false, longest: 0, planets: 0 });
  expect(streakOf(run('2026-12-10', 18), T)).toEqual({ days: 18, todayCounts: false, longest: 18, planets: 2 });
  expect(streakOf(run(T, 19), T)).toMatchObject({ days: 19, todayCounts: true });
});

test('a missed day starts it again, and a later date repairs it', () => {
  expect(streakOf(run('2026-12-09', 5), T)).toMatchObject({ days: 0, longest: 5 });
  expect(streakOf([...run('2026-11-30', 7), ...run(T, 8)], T)).toMatchObject({ days: 8, longest: 8, planets: 2 });
  expect(streakOf([...run('2026-12-03', 6), ...run(T, 7), '2026-12-04'], T)).toMatchObject({ days: 14, planets: 2 });
});

test('year ends, repeats and the future', () => {
  expect(streakOf(run('2027-01-01', 3), '2027-01-01').days).toBe(3);
  expect(streakOf([T, T, '2026-12-12', '2026-12-10'], T)).toMatchObject({ days: 2, longest: 2 });
});

test('the week runs Monday to Sunday', () => {
  expect(weekOf(run('2026-12-10', 18), T).map((d) => d.state)).toEqual(['on', 'on', 'on', 'on', 'today', 'off', 'off']);
  expect(weekOf([T], T)[4].state).toBe('on');
  expect(weekOf([], '2026-12-13')[6].state).toBe('today');
  expect(weekOf(['2026-12-12'], T)[5].state).toBe('off'); // a later date lights nothing
  expect(weekOf([], T).map((d) => d.letter).join('')).toBe('MTWTFSS');
});

test('the label', () => {
  expect([0, 1, 18].map(streakLabel)).toEqual(['Start a streak today', '1 day', '18 days']);
});

test('outfits are won by the best streak', () => {
  expect(wonOutfits(2)).toEqual([]);
  expect(wonOutfits(14)).toEqual(['party', 'salakot', 'shades']);
  expect(PLANETS).toHaveLength(12);
});

test('the next prize', () => {
  expect(nextPrize(0, 0, 0)).toBe('PLANET IN 7 DAYS');
  expect(nextPrize(18, 2, 18)).toBe('PLANET IN 3 DAYS');
  expect(nextPrize(20, 2, 20)).toBe('PLANET IN 1 DAY');
  expect(nextPrize(84, 12, 84)).toBe('CROWN IN 16 DAYS');
  expect(nextPrize(100, 12, 100)).toBeNull();
});

test('the solar system: two planets to an orbit, and a dashed orbit for the next', () => {
  const orbits = (n: number) => systemLayout(n).orbits;
  expect(systemLayout(0)).toEqual({ orbits: [{ a: 90, dashed: true }], places: [] });
  expect(orbits(2)).toEqual([{ a: 50, dashed: false }, { a: 132, dashed: true }]);
  expect(orbits(3)).toEqual([{ a: 50, dashed: false }, { a: 132, dashed: false }]);
  expect(orbits(12).map((o) => o.dashed)).toEqual(Array(6).fill(false));
  const { places } = systemLayout(12);
  expect(places).toHaveLength(12);
  expect(new Set(places.map((p) => `${p.orbit} ${p.phase}`)).size).toBe(12);
});
