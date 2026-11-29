import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { ValidEntry } from '../rules/entries';
import { setSetting } from './settings';

/** Saves a new Entry and remembers its Account as the last-used one, together. */
export async function addEntry(db: SQLiteDatabase, entry: ValidEntry) {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO entries (id, kind, amount, date, note, created_at, account_id, category_id, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      randomUUID(), entry.kind, entry.amount, entry.date, entry.note, now, entry.accountId, entry.categoryId, now,
    );
    await setSetting(db, 'last_used_account', entry.accountId);
  });
}
