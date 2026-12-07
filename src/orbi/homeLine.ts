import type { Mood, Summary } from './protocol';

export type CachedLine = { text: string; mood: Mood; key: string; day: string; count: number };

const DAILY_CAP = 1;

/** Same summary, same string: buildSummary fixes the field order. */
export const summaryKey = (s: Summary) => JSON.stringify(s);

/** A new line only when the money changed, and at most DAILY_CAP a day so Gemini isn't hit on every focus. */
export function shouldRefresh(cached: CachedLine | null, key: string, today: string) {
  if (!cached) return true;
  if (cached.key === key) return false;
  return cached.day !== today || cached.count < DAILY_CAP;
}

/** What the card says: the line only while it still matches today's numbers, else a neutral prompt. */
export const lineText = (line: CachedLine, currentKey: string | null, hideBalances: boolean) =>
  !hideBalances && currentKey === line.key ? line.text : 'Tap to talk';

const MOODS: Mood[] = ['happy', 'cheeky', 'thinking', 'celebrating', 'worried', 'surprised'];

/** The cache can be anything (a restored Backup, an old build), so check its shape before trusting it. */
export function parseCachedLine(raw: string | null): CachedLine | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    const ok = v && typeof v.text === 'string' && typeof v.key === 'string' && typeof v.day === 'string' && typeof v.count === 'number' && MOODS.includes(v.mood);
    return ok ? (v as CachedLine) : null;
  } catch {
    return null;
  }
}
