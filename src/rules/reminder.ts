// Which of the next 7 nights get the 9 PM reminder (spec: docs/superpowers/specs/2026-12-12-smart-reminder-design.md).
import { addDays, today } from './dates';

export const REMINDER_HOUR = 21; // 9 PM

export type Night = { date: string; title: string; body: string };

/** streakDays is loadStreak().days: through today when today counts, through yesterday when it doesn't. */
export function reminderNights(now: Date, todayCounts: boolean, streakDays: number): Night[] {
  const tonight = !todayCounts && now.getHours() < REMINDER_HOUR;
  const first = tonight ? today(now) : addDays(today(now), 1);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(first, i);
    if (i === 0 && streakDays > 0 && (tonight || todayCounts)) {
      return { date, title: `Keep your ${streakDays}-day streak`, body: "Log today's spending." };
    }
    return { date, title: 'Did you log your spending today?', body: 'Tap to open Kepler.' };
  });
}
