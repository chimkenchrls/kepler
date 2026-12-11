import type { SQLiteDatabase } from 'expo-sqlite';

import { type Outfit, PLANETS, streakOf, type Streak, type WeekDay, weekOf, wonOutfits } from '../rules/streak';
import { getSetting, setSetting } from './settings';

export type StreakState = Streak & { best: number; week: WeekDay[] };

/** wear: what Orbi puts on now. outfit: the one to announce. planet: the one to show, an index into PLANETS. */
export type News = { days: number; cheer: boolean; wear: Outfit | null; outfit: Outfit | null; planet: number | null };

const count = (s: string | null) => (s !== null && /^\d+$/.test(s) ? Number(s) : null);

// A damaged saved list counts as empty, so Home still opens.
async function noSpendDays(db: SQLiteDatabase): Promise<string[]> {
  try {
    const list = JSON.parse((await getSetting(db, 'no_spend_days')) ?? '[]');
    return Array.isArray(list) ? list.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];
  } catch {
    return [];
  }
}

/** Only reads. The saved best and planets only go up, so deleting Entries never lowers them. */
export async function loadStreak(db: SQLiteDatabase, today: string): Promise<StreakState> {
  const [saved, rows, best, planets] = await Promise.all([
    noSpendDays(db),
    db.getAllAsync<{ date: string }>('SELECT DISTINCT date FROM entries'),
    getSetting(db, 'streak_best'),
    getSetting(db, 'planets'),
  ]);
  const dates = [...saved, ...rows.map((r) => r.date)];
  const streak = streakOf(dates, today);
  return {
    ...streak,
    best: Math.max(count(best) ?? 0, streak.longest),
    planets: Math.min(PLANETS.length, Math.max(count(planets) ?? 0, streak.planets)),
    week: weekOf(dates, today),
  };
}

/** Saves first, then returns; null when nothing is new. */
export async function takeNews(db: SQLiteDatabase, today: string): Promise<News | null> {
  const [state, best, planets, cheered] = await Promise.all([
    loadStreak(db, today),
    getSetting(db, 'streak_best'),
    getSetting(db, 'planets'),
    getSetting(db, 'streak_cheered'),
  ]);
  const first = count(best) === null;
  const known = wonOutfits(count(best) ?? 0);
  const wear = wonOutfits(state.best).filter((o) => !known.includes(o)).pop() ?? null;
  const planet = !first && state.planets > (count(planets) ?? 0) ? state.planets - 1 : null;
  const cheer = state.todayCounts && cheered !== today;
  await setSetting(db, 'streak_best', String(state.best));
  await setSetting(db, 'planets', String(state.planets));
  if (cheer) await setSetting(db, 'streak_cheered', today);
  if (!cheer && !wear && planet === null) return null;
  return { days: state.days, cheer, wear, outfit: first ? null : wear, planet };
}

/** News not shown yet, with what came after it: the latest of each kind. */
export function joinNews(old: News | null, next: News): News {
  if (!old) return next;
  return { ...next, days: next.cheer ? next.days : old.days, cheer: next.cheer || old.cheer, outfit: next.outfit ?? old.outfit, planet: next.planet ?? old.planet };
}

/** Counts today as a day with no spending. Safe to call twice. */
export async function spendNothing(db: SQLiteDatabase, today: string): Promise<void> {
  const days = await noSpendDays(db);
  if (!days.includes(today)) await setSetting(db, 'no_spend_days', JSON.stringify([...days, today]));
}
