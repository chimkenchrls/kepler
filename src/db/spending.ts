import type { SQLiteDatabase } from 'expo-sqlite';

import { monthRange } from '../rules/dates';
import type { FeesCategory } from '../rules/spending';
import { type EntryRow, listEntries } from './entries';

/** A month's Entries and the built-in Fees Category, for Where it went. */
export async function loadSpending(db: SQLiteDatabase, month: string): Promise<{ entries: EntryRow[]; fees: FeesCategory }> {
  const [entries, fees] = await Promise.all([
    listEntries(db, monthRange(month)),
    db.getFirstAsync<FeesCategory>('SELECT id, name, icon FROM categories WHERE built_in = 1'),
  ]);
  return { entries, fees: fees! };
}
