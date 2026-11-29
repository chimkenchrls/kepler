import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { AccountTotals } from '../rules/balance';

export type AccountKind = 'cash' | 'gcash' | 'maya' | 'bank';

export type Account = {
  id: string;
  name: string;
  kind: AccountKind;
  startingBalance: number; // centavos
};

const COLUMNS = 'id, name, kind, starting_balance AS startingBalance';

/** Every Account, active ones first, in list order, with the totals the balance rule needs and its Entry count. */
export function listAccounts(db: SQLiteDatabase) {
  const sum = (column: string, where: string) =>
    `(SELECT COALESCE(SUM(${column}), 0) FROM entries WHERE ${where}) AS`;
  return db.getAllAsync<Account & AccountTotals & { archived: number; entries: number }>(
    `SELECT ${COLUMNS}, archived,
       (SELECT COUNT(*) FROM entries WHERE account_id = accounts.id OR to_account_id = accounts.id) AS entries,
       ${sum('amount', "account_id = accounts.id AND kind = 'income'")} income,
       ${sum('amount', "account_id = accounts.id AND kind = 'expense'")} expenses,
       ${sum('amount', 'to_account_id = accounts.id')} transfersIn,
       ${sum('amount', "account_id = accounts.id AND kind = 'transfer'")} transfersOut,
       ${sum('fee', "account_id = accounts.id AND kind = 'transfer'")} fees
     FROM accounts ORDER BY archived, position`,
  );
}

/** Adds the Account at the end of the list. */
export async function addAccount(db: SQLiteDatabase, { name, kind, startingBalance }: Omit<Account, 'id'>) {
  await db.runAsync(
    `INSERT INTO accounts (id, name, kind, starting_balance, position, updated_at)
     SELECT ?, ?, ?, ?, COALESCE(MAX(position) + 1, 0), ? FROM accounts`,
    randomUUID(), name, kind, startingBalance, new Date().toISOString(),
  );
}

export async function updateAccount(db: SQLiteDatabase, { id, name, kind, startingBalance }: Account) {
  await db.runAsync(
    'UPDATE accounts SET name = ?, kind = ?, starting_balance = ?, updated_at = ? WHERE id = ?',
    name, kind, startingBalance, new Date().toISOString(), id,
  );
}

export async function archiveAccount(db: SQLiteDatabase, id: string) {
  await db.runAsync('UPDATE accounts SET archived = 1, updated_at = ? WHERE id = ?', new Date().toISOString(), id);
}

/** Brings an Archived Account back at the end of the list. */
export async function unarchiveAccount(db: SQLiteDatabase, id: string) {
  await db.runAsync(
    'UPDATE accounts SET archived = 0, position = (SELECT MAX(position) + 1 FROM accounts), updated_at = ? WHERE id = ?',
    new Date().toISOString(), id,
  );
}

/** Removes an Account for good. The database refuses if any Entry still uses it. */
export async function deleteAccount(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM accounts WHERE id = ?', id);
}
