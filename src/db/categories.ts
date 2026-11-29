import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { monthOf, today } from '../rules/dates';
import { setCategoryLimit } from './budget';

export type CategoryType = 'expense' | 'income';

/** `icon` is a saved icon key (see rules/icons), or null for the dot. */
export type Category = { id: string; name: string; icon: string | null; position: number; builtIn: number; archived: number; entries: number };

/** Every Category of one type, active ones first, in list order, with its Entry count. */
export function listCategories(db: SQLiteDatabase, type: CategoryType) {
  return db.getAllAsync<Category>(
    `SELECT id, name, icon, position, built_in AS builtIn, archived,
       (SELECT COUNT(*) FROM entries WHERE category_id = categories.id) AS entries
     FROM categories WHERE type = ? ORDER BY archived, position`,
    type,
  );
}

/** Adds the Category at the end of its list. */
export async function addCategory(db: SQLiteDatabase, type: CategoryType, name: string, icon: string | null) {
  await db.runAsync(
    `INSERT INTO categories (id, name, icon, type, position, updated_at)
     SELECT ?, ?, ?, ?, COALESCE(MAX(position) + 1, 0), ? FROM categories WHERE type = ?`,
    randomUUID(), name, icon, type, new Date().toISOString(), type,
  );
}

/** Saves a Category's name and icon. */
export async function updateCategory(db: SQLiteDatabase, id: string, name: string, icon: string | null) {
  await db.runAsync('UPDATE categories SET name = ?, icon = ?, updated_at = ? WHERE id = ?', name, icon, new Date().toISOString(), id);
}

/** Swaps two Categories' places in their list, in one statement so it can't half-apply. */
export async function swapCategories(db: SQLiteDatabase, a: Category, b: Category) {
  await db.runAsync(
    'UPDATE categories SET position = CASE id WHEN ? THEN ? ELSE ? END, updated_at = ? WHERE id IN (?, ?)',
    a.id, b.position, a.position, new Date().toISOString(), a.id, b.id,
  );
}

/** Archives a Category and ends its limit from this month on. Unarchiving doesn't bring the limit back. */
export async function archiveCategory(db: SQLiteDatabase, id: string) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE categories SET archived = 1, updated_at = ? WHERE id = ?', new Date().toISOString(), id);
    if (await db.getFirstAsync('SELECT 1 FROM category_limit_changes WHERE category_id = ?', id)) {
      await setCategoryLimit(db, monthOf(today()), id, null);
    }
  });
}

/** Brings an Archived Category back at the end of its list. */
export async function unarchiveCategory(db: SQLiteDatabase, id: string) {
  await db.runAsync(
    `UPDATE categories SET archived = 0, updated_at = ?,
       position = (SELECT MAX(c.position) + 1 FROM categories c WHERE c.type = categories.type)
     WHERE id = ?`,
    new Date().toISOString(), id,
  );
}

/** Removes a Category and its limit history for good. The database refuses (and keeps both) if any Entry still uses it. */
export async function deleteCategory(db: SQLiteDatabase, id: string) {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM category_limit_changes WHERE category_id = ?', id);
    await db.runAsync('DELETE FROM categories WHERE id = ?', id);
  });
}
