import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { type BudgetChange, budgetInEffect, type LimitChange, limitsInEffect, type MonthSpending, spentIn, spentOn } from '../rules/budget';
import { monthRange } from '../rules/dates';
import { listEntries } from './entries';

/** Each Category limit in effect for a month, in list order, with the Category's name. */
export async function categoryLimits(db: SQLiteDatabase, month: string) {
  const changes = await db.getAllAsync<LimitChange & { name: string }>(
    `SELECT l.category_id AS categoryId, l.effective_month AS effectiveMonth, l.amount, c.name
     FROM category_limit_changes l JOIN categories c ON c.id = l.category_id ORDER BY c.position`,
  );
  const names = new Map(changes.map((c) => [c.categoryId, c.name]));
  return [...limitsInEffect(changes, month)].map(([categoryId, limit]) => ({ categoryId, name: names.get(categoryId)!, limit }));
}

/** A month's Monthly budget in effect, what it spent so far, and each Category limit with what that Category spent. */
export async function monthSpending(db: SQLiteDatabase, month: string): Promise<MonthSpending> {
  const [changes, limits, entries, fees] = await Promise.all([
    db.getAllAsync<BudgetChange>('SELECT effective_month AS effectiveMonth, amount FROM monthly_budget_changes'),
    categoryLimits(db, month),
    listEntries(db, monthRange(month)),
    db.getFirstAsync<{ id: string }>('SELECT id FROM categories WHERE built_in = 1'),
  ]);
  return {
    budget: budgetInEffect(changes, month),
    spent: spentIn(entries),
    limits: limits.map((l) => ({ ...l, spent: spentOn(entries, l.categoryId, fees!.id) })),
  };
}

/**
 * Sets (or with null, removes) the Monthly budget from `month` on. A second change in the same month replaces the first.
 * Removing it removes every Category limit from `month` on too.
 */
export async function setMonthlyBudget(db: SQLiteDatabase, month: string, amount: number | null) {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO monthly_budget_changes (id, effective_month, amount, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (effective_month) DO UPDATE SET amount = excluded.amount, updated_at = excluded.updated_at`,
      randomUUID(), month, amount, new Date().toISOString(),
    );
    if (amount === null) {
      for (const { categoryId } of await categoryLimits(db, month)) await setCategoryLimit(db, month, categoryId, null);
    }
  });
}

/** Sets (or with null, removes) one Category's limit from `month` on. A second change in the same month replaces the first. */
export async function setCategoryLimit(db: SQLiteDatabase, month: string, categoryId: string, amount: number | null) {
  await db.runAsync(
    `INSERT INTO category_limit_changes (id, category_id, effective_month, amount, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (category_id, effective_month) DO UPDATE SET amount = excluded.amount, updated_at = excluded.updated_at`,
    randomUUID(), categoryId, month, amount, new Date().toISOString(),
  );
}
