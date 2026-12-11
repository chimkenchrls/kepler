// The daily streak (docs/superpowers/specs/2026-12-11-daily-streak-design.md).
import { addDays, toLocalDate } from './dates';

export type Streak = { days: number; todayCounts: boolean; longest: number; planets: number };

/** dates: any order, repeats allowed, later than today ignored. planets: the sum of floor(run length / 7) over every run. */
export function streakOf(dates: string[], today: string): Streak {
  const set = new Set(dates.filter((d) => d <= today));
  let longest = 0;
  let planets = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue; // not the start of a run
    let n = 1;
    while (set.has(addDays(d, n))) n++;
    longest = Math.max(longest, n);
    planets += Math.floor(n / 7);
  }
  const todayCounts = set.has(today);
  let days = 0;
  for (let d = todayCounts ? today : addDays(today, -1); set.has(d); d = addDays(d, -1)) days++;
  return { days, todayCounts, longest, planets };
}

export type WeekDay = { letter: string; state: 'on' | 'today' | 'off' }; // today: not counted yet

/** This week, Monday to Sunday. */
export function weekOf(dates: string[], today: string): WeekDay[] {
  const monday = addDays(today, -((toLocalDate(today).getDay() + 6) % 7));
  return [...'MTWTFSS'].map((letter, i) => {
    const d = addDays(monday, i);
    return { letter, state: d <= today && dates.includes(d) ? 'on' : d === today ? 'today' : 'off' };
  });
}

export function streakLabel(days: number): string {
  return days === 0 ? 'Start a streak today' : days === 1 ? '1 day' : `${days} days`;
}

/** What Home shows of the streak: the card, the small number by the date, or both. */
export type StreakOnHome = 'card' | 'number' | 'both';

export type Outfit = 'party' | 'salakot' | 'shades' | 'helmet' | 'crown';

/** `won` is how the celebration names it. */
export const OUTFITS: { key: Outfit; name: string; won: string; days: number }[] = [
  { key: 'party', name: 'Party hat', won: 'a party hat', days: 3 },
  { key: 'salakot', name: 'Salakot', won: 'a salakot', days: 7 },
  { key: 'shades', name: 'Sunglasses', won: 'sunglasses', days: 14 },
  { key: 'helmet', name: 'Astronaut helmet', won: 'an astronaut helmet', days: 30 },
  { key: 'crown', name: 'Crown', won: 'a crown', days: 100 },
];

/** The outfits a best streak has won. */
export function wonOutfits(best: number): Outfit[] {
  return OUTFITS.filter((o) => o.days <= best).map((o) => o.key);
}

export const PLANETS: { name: string; fact: string }[] = [
  { name: 'Kepler-22b', fact: 'It sits where water could be liquid, not too hot and not too cold.' },
  { name: 'Kepler-186f', fact: 'About the size of Earth, circling a small red sun.' },
  { name: 'Kepler-16b', fact: 'It orbits two suns, like Tatooine in Star Wars.' },
  { name: 'Kepler-37b', fact: 'A tiny world, only a little bigger than our Moon.' },
  { name: 'Kepler-78b', fact: 'Its whole year lasts about 8.5 hours.' },
  { name: 'Kepler-7b', fact: 'The first planet outside our solar system to have its clouds mapped.' },
  { name: 'Kepler-452b', fact: 'Its year is 385 days, almost like ours.' },
  { name: 'Kepler-90i', fact: 'Found with the help of AI.' },
  { name: 'Kepler-10b', fact: 'Its year is shorter than one Earth day.' },
  { name: 'Kepler-62f', fact: 'Only 40% bigger than Earth.' },
  { name: 'Kepler-444b', fact: 'More than twice as old as Earth.' },
  { name: 'Kepler-1649c', fact: 'Scientists missed it at first, then found it in old data.' },
];

const inDays = (n: number) => `${n} ${n === 1 ? 'DAY' : 'DAYS'}`;

/** Days until a streak's next planet. */
export function daysToPlanet(days: number): number {
  return 7 - (days % 7);
}

/** The Home tag: the next planet, then the next outfit, then nothing. */
export function nextPrize(days: number, planets: number, best: number): string | null {
  if (planets < PLANETS.length) return `PLANET IN ${inDays(daysToPlanet(days))}`;
  const outfit = OUTFITS.find((o) => o.days > best);
  return outfit ? `${outfit.name.toUpperCase()} IN ${inDays(outfit.days - days)}` : null;
}

/** The Streak screen's solar system. Orbits from the inside out, two planets to each; `a` is the half-width. Dashed: no planet yet. */
export function systemLayout(planets: number): { orbits: { a: number; dashed: boolean }[]; places: { orbit: number; phase: number }[] } {
  const k = Math.min(6, Math.floor(planets / 2) + 1);
  return {
    orbits: Array.from({ length: k }, (_, j) => ({ a: k === 1 ? 90 : 50 + (82 * j) / (k - 1), dashed: j * 2 >= planets })),
    places: Array.from({ length: planets }, (_, i) => ({ orbit: Math.floor(i / 2), phase: Math.PI * (i % 2) + 2.4 * Math.floor(i / 2) })),
  };
}
