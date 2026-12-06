import type { Messages } from './protocol';

export type SavedMessages = Messages & { month: string }; // month: 'YYYY-MM'

/** The saved count, only when it is this month's. The setting can be anything (a restored Backup), so check its shape. */
export function parseMessages(raw: string | null, month: string): Messages | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    const ok = v && v.month === month && Number.isInteger(v.left) && Number.isInteger(v.of) && v.left >= 0 && v.of > 0;
    return ok ? { left: v.left, of: v.of } : null;
  } catch {
    return null;
  }
}
