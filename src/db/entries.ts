import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { ValidEntry } from '../rules/entries';
import { setSetting } from './settings';

/** Saves a new Entry and remembers its Account as the last-used one, together. */
export async function addEntry(db: SQLiteDatabase, entry: ValidEntry) {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO entries (id, kind, amount, date, note, created_at, account_id, to_account_id, category_id, fee, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      randomUUID(), entry.kind, entry.amount, entry.date, entry.note, now, entry.accountId,
      entry.kind === 'transfer' ? entry.toAccountId : null,
      entry.kind === 'transfer' ? null : entry.categoryId,
      entry.kind === 'transfer' ? entry.fee : null,
      now,
    );
    await setSetting(db, 'last_used_account', entry.accountId);
  });
}

export type EntryRow = {
  id: string;
  kind: 'expense' | 'income' | 'transfer';
  amount: number; // centavos
  date: string;
  note: string | null;
  fee: number | null; // Transfer only
  accountName: string; // the Account, or From for a Transfer
  toAccountName: string | null; // Transfer only
  categoryName: string | null; // null for a Transfer
};

/** One month's Entries, newest day first and newest-created first within a day. Archived names still show. */
export function listEntries(db: SQLiteDatabase, { start, end }: { start: string; end: string }) {
  return db.getAllAsync<EntryRow>(
    `SELECT e.id, e.kind, e.amount, e.date, e.note, e.fee,
       a.name AS accountName, t.name AS toAccountName, c.name AS categoryName
     FROM entries e
     JOIN accounts a ON a.id = e.account_id
     LEFT JOIN accounts t ON t.id = e.to_account_id
     LEFT JOIN categories c ON c.id = e.category_id
     WHERE e.date BETWEEN ? AND ?
     ORDER BY e.date DESC, e.created_at DESC`,
    start, end,
  );
}
