import { router } from 'expo-router';
import { act } from 'react';
import { createRoot, type Root } from 'test-renderer';

import type { StreakState } from '../db/streak';
import { THEMES as mockThemes } from '../theme';
import { StreakCard, StreakNumber } from './StreakCard';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('../prefs', () => ({ useTheme: () => mockThemes.dark, useStyles: (make: (t: typeof mockThemes.dark) => unknown) => make(mockThemes.dark) }));

const WEEK = [...'MTWTFSS'].map((letter, i) => ({ letter, state: i < 4 ? ('on' as const) : i === 4 ? ('today' as const) : ('off' as const) }));
const STREAK: StreakState = { days: 18, todayCounts: false, longest: 18, planets: 2, best: 18, week: WEEK };
const onSpentNothing = jest.fn();
let root: Root;

async function show(streak: Partial<StreakState> = {}) {
  root = createRoot();
  await act(async () => root.render(<StreakCard streak={{ ...STREAK, ...streak }} onSpentNothing={onSpentNothing} />));
  return JSON.stringify(root.container.toJSON());
}
const button = (label: string) => root.container.queryAll((n) => !!n.props.onClick && String(n.props.accessibilityLabel).startsWith(label))[0];
const press = (label: string) => act(async () => button(label).props.onClick({}));

beforeEach(() => jest.clearAllMocks());
afterEach(() => act(async () => root.unmount()));

test('before today counts: the streak, the next prize and the button', async () => {
  const shown = await show();
  expect(shown).toContain('"18 days"');
  expect(shown).toContain('"PLANET IN 3 DAYS"');
  expect(shown).toContain('"I spent nothing today"');
  expect(shown).not.toContain('"Done for today"');
  expect(button('Streak: 18 days. Today not counted yet')).toBeDefined();
});

test('once today counts: done, and no button', async () => {
  const shown = await show({ todayCounts: true });
  expect(shown).toContain('"Done for today"');
  expect(shown).not.toContain('I spent nothing today');
  expect(button('Streak: 18 days. Done for today')).toBeDefined();
});

test('no streak yet', async () => {
  expect(await show({ days: 0 })).toContain('"Start a streak today"');
});

test('nothing left to win: no tag', async () => {
  expect(await show({ planets: 12, best: 100 })).not.toContain(' IN ');
});

test('the button saves the day, the rest opens the Streak screen', async () => {
  await show();
  await press('I spent nothing today');
  expect(onSpentNothing).toHaveBeenCalledTimes(1);
  expect(router.push).not.toHaveBeenCalled();
  await press('Streak: 18 days');
  expect(router.push).toHaveBeenCalledWith('/streak');
  expect(onSpentNothing).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(button('Streak: 18 days').toJSON())).not.toContain('I spent nothing today'); // TalkBack can't reach a button inside a button
});

test('the small number opens the Streak screen, and shows even at 0', async () => {
  root = createRoot();
  const number = (days: number, todayCounts: boolean) => act(async () => root.render(<StreakNumber days={days} todayCounts={todayCounts} />));
  await number(18, true);
  expect(JSON.stringify(root.container.toJSON())).toContain('"18"');
  await press('Streak: 18 days. Done for today');
  expect(router.push).toHaveBeenCalledWith('/streak');
  await number(0, false);
  expect(button('Start a streak today. Today not counted yet')).toBeDefined();
});
