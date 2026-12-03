import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting } from './settings';

/** True on a fresh install: the first-open setup was never finished or skipped, and nothing is logged yet. */
export async function needsSetup(db: SQLiteDatabase) {
  if ((await getSetting(db, 'setup_done')) !== null) return false;
  return (await db.getFirstAsync('SELECT 1 FROM entries LIMIT 1')) === null;
}
