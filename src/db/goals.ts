import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

export type Goal = {
  id: string;
  name: string;
  target: number; // centavos
  targetDate: string | null; // YYYY-MM-DD
  accountIds: string[];
};

/** Every goal in list order, with the Accounts its money sits in. */
export async function listGoals(db: SQLiteDatabase): Promise<Goal[]> {
  const goals = await db.getAllAsync<Omit<Goal, 'accountIds'>>(
    'SELECT id, name, target, target_date AS targetDate FROM goals ORDER BY position',
  );
  const links = await db.getAllAsync<{ goalId: string; accountId: string }>(
    'SELECT goal_id AS goalId, account_id AS accountId FROM goal_accounts',
  );
  return goals.map((g) => ({ ...g, accountIds: links.filter((l) => l.goalId === g.id).map((l) => l.accountId) }));
}

/** Adds the goal at the end of the list (no id) or updates it, then replaces its Accounts. All or nothing. */
export async function saveGoal(db: SQLiteDatabase, { id, name, target, targetDate, accountIds }: Omit<Goal, 'id'> & { id?: string }) {
  const now = new Date().toISOString();
  const goalId = id ?? randomUUID();
  await db.withTransactionAsync(async () => {
    if (id) {
      await db.runAsync('UPDATE goals SET name = ?, target = ?, target_date = ?, updated_at = ? WHERE id = ?', name, target, targetDate, now, id);
    } else {
      await db.runAsync(
        `INSERT INTO goals (id, name, target, target_date, position, created_at, updated_at)
         SELECT ?, ?, ?, ?, COALESCE(MAX(position) + 1, 0), ?, ? FROM goals`,
        goalId, name, target, targetDate, now, now,
      );
    }
    await db.runAsync('DELETE FROM goal_accounts WHERE goal_id = ?', goalId);
    for (const accountId of accountIds) {
      await db.runAsync('INSERT INTO goal_accounts (goal_id, account_id) VALUES (?, ?)', goalId, accountId);
    }
  });
}

/** Removes a goal and its links. Its Accounts and their Entries stay. */
export async function deleteGoal(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM goals WHERE id = ?', id);
}
