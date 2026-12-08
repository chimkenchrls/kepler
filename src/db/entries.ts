import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { ValidEntry } from '../rules/entries';
import { setSetting } from './settings';

/** The values for kind, amount, date, note, account_id, to_account_id, category_id, fee; another kind's fields are saved as NULL. */
const values = (entry: ValidEntry) => [
  entry.kind, entry.amount, entry.date, entry.note, entry.accountId,
  entry.kind === 'transfer' ? entry.toAccountId : null,
  entry.kind === 'transfer' ? null : entry.categoryId,
  entry.kind === 'transfer' ? entry.fee : null,
];

/** Saves a new Entry and remembers its Account as the last-used one, together. With an `id`, a second save of it fails. */
export async function addEntry(db: SQLiteDatabase, entry: ValidEntry, id: string = randomUUID()) {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO entries (kind, amount, date, note, account_id, to_account_id, category_id, fee, id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ...values(entry), id, now, now,
    );
    await setSetting(db, 'last_used_account', entry.accountId);
  });
}

/** Saves changes to an Entry. Its ID and created_at stay, so it keeps its place within its day. */
export async function updateEntry(db: SQLiteDatabase, id: string, entry: ValidEntry) {
  await db.runAsync(
    `UPDATE entries SET kind = ?, amount = ?, date = ?, note = ?, account_id = ?, to_account_id = ?, category_id = ?, fee = ?, updated_at = ?
     WHERE id = ?`,
    ...values(entry), new Date().toISOString(), id,
  );
}

/** Removes an Entry for good; there is no undo. */
export async function deleteEntry(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM entries WHERE id = ?', id);
}

export type EntryRow = {
  id: string;
  kind: 'expense' | 'income' | 'transfer';
  amount: number; // centavos
  date: string;
  note: string | null;
  fee: number | null; // Transfer only
  accountId: string; // the Account, or From for a Transfer
  accountName: string;
  toAccountId: string | null; // Transfer only
  toAccountName: string | null;
  categoryId: string | null; // null for a Transfer
  categoryName: string | null;
  categoryIcon: string | null;
};

const SELECT = `SELECT e.id, e.kind, e.amount, e.date, e.note, e.fee,
    e.account_id AS accountId, a.name AS accountName, e.to_account_id AS toAccountId, t.name AS toAccountName,
    e.category_id AS categoryId, c.name AS categoryName, c.icon AS categoryIcon
  FROM entries e
  JOIN accounts a ON a.id = e.account_id
  LEFT JOIN accounts t ON t.id = e.to_account_id
  LEFT JOIN categories c ON c.id = e.category_id`;

/** One month's Entries, newest day first and newest-created first within a day. Archived names still show. */
export function listEntries(db: SQLiteDatabase, { start, end }: { start: string; end: string }) {
  return db.getAllAsync<EntryRow>(`${SELECT} WHERE e.date BETWEEN ? AND ? ORDER BY e.date DESC, e.created_at DESC`, start, end);
}

export function getEntry(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<EntryRow>(`${SELECT} WHERE e.id = ?`, id);
}
