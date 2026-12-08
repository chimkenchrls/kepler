import type { SQLiteDatabase } from 'expo-sqlite';

import { type Account, addAccount, listAccounts, updateAccount } from './accounts';
import { getSetting } from './settings';

/** True on a fresh install: the first-open setup was never finished or skipped, and nothing is logged yet. */
export async function needsSetup(db: SQLiteDatabase) {
  if ((await getSetting(db, 'setup_done')) !== null) return false;
  return (await db.getFirstAsync('SELECT 1 FROM entries LIMIT 1')) === null;
}

/** Saves what each kind of Account holds: into the first active one of that kind (Cash is already there), else a new Spending Account. Safe to run again after a failure. */
export async function saveMoney(db: SQLiteDatabase, money: Pick<Account, 'name' | 'kind' | 'startingBalance'>[]) {
  const existing = await listAccounts(db);
  for (const m of money) {
    const account = existing.find((a) => a.kind === m.kind && a.archived === 0);
    if (account) await updateAccount(db, { ...account, startingBalance: m.startingBalance });
    else await addAccount(db, { ...m, inDaily: 1 });
  }
}
