// Preference rules (docs/superpowers/specs/2026-12-04-preferences-design.md).
import { tidyName } from './names';

export type ThemeSetting = 'dark' | 'light' | 'system';
export type Scheme = 'dark' | 'light';

/** The look to draw. A missing or unknown setting is dark, so nothing changes until the user picks. */
export function resolveScheme(setting: string | null, phone: 'light' | 'dark' | null | undefined): Scheme {
  if (setting === 'light') return 'light';
  if (setting === 'system') return phone === 'light' ? 'light' : 'dark';
  return 'dark';
}

/** A trimmed, capitalized name of at most 30 characters, or null when there's nothing left. */
export function cleanName(text: string): string | null {
  return tidyName(text).slice(0, 30).trimEnd() || null;
}

// Long enough to ride out the phone's own PIN screen, a share sheet or a quick switch to GCash.
export const LOCK_GRACE_MS = 60_000;

export function shouldLock(s: { lockOn: boolean; hasScreenLock: boolean; coldStart: boolean; awayMs: number }): boolean {
  return s.lockOn && s.hasScreenLock && (s.coldStart || s.awayMs >= LOCK_GRACE_MS);
}
