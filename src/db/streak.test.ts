import type { SQLiteDatabase } from 'expo-sqlite';

import { addDays } from '../rules/dates';
import { getSetting, setSetting } from './settings';
import { joinNews, loadStreak, type News, spendNothing, takeNews } from './streak';

jest.mock('./settings');

const T = '2026-12-11';
const settings = new Map<string, string>();
let dates: string[] = [];
const db = { getAllAsync: async () => dates.map((date) => ({ date })) } as unknown as SQLiteDatabase;
const run = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, -i));

beforeEach(() => {
  settings.clear();
  dates = [];
  (getSetting as jest.Mock).mockImplementation(async (_db, key) => settings.get(key) ?? null);
  (setSetting as jest.Mock).mockImplementation(async (_db, key, value) => { settings.set(key, value); });
});

describe('loadStreak', () => {
  test('merges no-spend days with Entry dates', async () => {
    dates = ['2026-12-10'];
    settings.set('no_spend_days', JSON.stringify(['2026-12-09', T]));
    expect(await loadStreak(db, T)).toMatchObject({ days: 3, todayCounts: true });
  });

  test('the saved best and planets survive having no Entries, planets stay at 12 or less', async () => {
    settings.set('streak_best', '30');
    settings.set('planets', '4');
    expect(await loadStreak(db, T)).toMatchObject({ days: 0, best: 30, planets: 4 });
    settings.set('planets', '40');
    expect((await loadStreak(db, T)).planets).toBe(12);
  });

  test.each(['junk', '{}', '[1,"x"]'])('a damaged list (%s) counts as empty', async (junk) => {
    settings.set('no_spend_days', junk);
    settings.set('streak_best', 'abc');
    expect(await loadStreak(db, T)).toMatchObject({ days: 0, best: 0, planets: 0 });
  });
});

describe('spendNothing', () => {
  test('saves the date once, and recovers from a junk list', async () => {
    await spendNothing(db, T);
    await spendNothing(db, T);
    expect(JSON.parse(settings.get('no_spend_days')!)).toEqual([T]);
    settings.set('no_spend_days', 'junk');
    await spendNothing(db, T);
    expect(JSON.parse(settings.get('no_spend_days')!)).toEqual([T]);
  });
});

describe('takeNews', () => {
  test('first run: past prizes arrive quietly', async () => {
    dates = run('2026-12-10', 18);
    expect(await takeNews(db, T)).toEqual({ days: 18, cheer: false, wear: 'shades', outfit: null, planet: null });
    expect(settings.get('streak_best')).toBe('18');
    expect(settings.get('planets')).toBe('2');
    expect(await takeNews(db, T)).toBeNull();
  });

  test('first run on an empty app', async () => {
    expect(await takeNews(db, T)).toBeNull();
    expect(settings.get('streak_best')).toBe('0');
    expect(settings.get('planets')).toBe('0');
  });

  test('a new outfit and planet come with the cheer, once', async () => {
    dates = run(T, 7);
    settings.set('streak_best', '6');
    settings.set('planets', '0');
    expect(await takeNews(db, T)).toEqual({ days: 7, cheer: true, wear: 'salakot', outfit: 'salakot', planet: 0 });
    expect(await takeNews(db, T)).toBeNull();
  });

  test('a short streak after a long one only cheers', async () => {
    dates = [T];
    settings.set('streak_best', '20');
    settings.set('planets', '2');
    expect(await takeNews(db, T)).toEqual({ days: 1, cheer: true, wear: null, outfit: null, planet: null });
  });

  test('a repaired streak brings the newest planet without a cheer', async () => {
    dates = run('2026-12-10', 14);
    settings.set('streak_best', '14');
    settings.set('planets', '0');
    expect(await takeNews(db, T)).toMatchObject({ cheer: false, wear: null, outfit: null, planet: 1 });
  });
});

test('news still waiting is kept when more arrives', () => {
  const old: News = { days: 14, cheer: true, wear: 'shades', outfit: 'shades', planet: 1 };
  // Not counted yet on the new day: the waiting cheer keeps its own number.
  expect(joinNews(old, { days: 0, cheer: false, wear: null, outfit: null, planet: 2 })).toMatchObject({ days: 14, cheer: true, outfit: 'shades', planet: 2 });
  expect(joinNews(old, { days: 15, cheer: true, wear: null, outfit: null, planet: null })).toMatchObject({ days: 15, cheer: true, outfit: 'shades', planet: 1 });
  expect(joinNews(null, old)).toEqual(old);
});
