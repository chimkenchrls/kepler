import type { SQLiteDatabase } from 'expo-sqlite';

import { currentBalance } from '../rules/balance';
import { dailyNumber, parsePaydays, type Daily, type PayEvery } from '../rules/daily';
import { listAccounts } from './accounts';
import { listEntries } from './entries';
import { getSetting } from './settings';

export type CycleKind = 'allowance' | 'salary';

/** The date of the latest cycle-Category Income on or before today, into any Account: its arrival starts a cycle. */
export async function lastCycleIncome(db: SQLiteDatabase, categoryId: string, today: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ last: string | null }>(
    "SELECT MAX(date) AS last FROM entries WHERE kind = 'income' AND category_id = ? AND date <= ?",
    categoryId, today,
  );
  return row?.last ?? null;
}

/** Today's number, worked out fresh from the database on every call; nothing derived is stored. */
export async function loadDaily(db: SQLiteDatabase, today: string): Promise<{ daily: Daily; kind: CycleKind }> {
  const [kind, everySetting, paydays, cycleSetting, allowanceSince, accounts, todays] = await Promise.all([
    getSetting(db, 'cycle_kind'),
    getSetting(db, 'cycle_every'),
    getSetting(db, 'paydays'),
    getSetting(db, 'cycle_category'),
    getSetting(db, 'allowance_since'),
    listAccounts(db),
    listEntries(db, { start: today, end: today }),
  ]);
  const cycle = cycleSetting === null ? null : await db.getFirstAsync<{ id: string }>('SELECT id FROM categories WHERE id = ?', cycleSetting);
  const counted = accounts.filter((a) => a.archived === 0 && a.inDaily === 1);
  const every: PayEvery = everySetting === 'weekly' || everySetting === 'twice' ? everySetting : 'monthly';
  const daily = dailyNumber({
    today,
    pool: new Set(counted.map((a) => a.id)),
    poolBalance: counted.reduce((sum, a) => sum + currentBalance(a), 0),
    todays,
    cycleCategoryId: cycle?.id ?? null,
    lastCycleIncome: cycle ? await lastCycleIncome(db, cycle.id, today) : null,
    allowanceSince,
    every,
    paydays: parsePaydays(paydays, every),
  });
  return { daily, kind: kind === 'salary' ? 'salary' : 'allowance' };
}
