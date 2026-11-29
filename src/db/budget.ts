import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { type BudgetChange, budgetInEffect, type MonthSpending, spentIn } from '../rules/budget';
import { monthRange } from '../rules/dates';
import { listEntries } from './entries';

/** A month's Monthly budget in effect and what it spent so far. */
export async function monthSpending(db: SQLiteDatabase, month: string): Promise<MonthSpending> {
  const [changes, entries] = await Promise.all([
    db.getAllAsync<BudgetChange>('SELECT effective_month AS effectiveMonth, amount FROM monthly_budget_changes'),
    listEntries(db, monthRange(month)),
  ]);
  return { budget: budgetInEffect(changes, month), spent: spentIn(entries) };
}

/** Sets (or with null, removes) the Monthly budget from `month` on. A second change in the same month replaces the first. */
export async function setMonthlyBudget(db: SQLiteDatabase, month: string, amount: number | null) {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO monthly_budget_changes (id, effective_month, amount, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (effective_month) DO UPDATE SET amount = excluded.amount, updated_at = excluded.updated_at`,
    randomUUID(), month, amount, now,
  );
}
