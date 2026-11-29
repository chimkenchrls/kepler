import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

export type CategoryType = 'expense' | 'income';

export type Category = { id: string; name: string; position: number; builtIn: number };

const COLUMNS = 'id, name, position, built_in AS builtIn';

/** Active Categories of one type, in list order. */
export function listCategories(db: SQLiteDatabase, type: CategoryType) {
  return db.getAllAsync<Category>(
    `SELECT ${COLUMNS} FROM categories WHERE type = ? AND archived = 0 ORDER BY position`,
    type,
  );
}

export function getCategory(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<Category>(`SELECT ${COLUMNS} FROM categories WHERE id = ?`, id);
}

/** Adds the Category at the end of its list. */
export async function addCategory(db: SQLiteDatabase, type: CategoryType, name: string) {
  await db.runAsync(
    `INSERT INTO categories (id, name, type, position, updated_at)
     SELECT ?, ?, ?, COALESCE(MAX(position) + 1, 0), ? FROM categories WHERE type = ?`,
    randomUUID(), name, type, new Date().toISOString(), type,
  );
}

export async function renameCategory(db: SQLiteDatabase, id: string, name: string) {
  await db.runAsync('UPDATE categories SET name = ?, updated_at = ? WHERE id = ?', name, new Date().toISOString(), id);
}

/** Swaps two Categories' places in their list, in one statement so it can't half-apply. */
export async function swapCategories(db: SQLiteDatabase, a: Category, b: Category) {
  await db.runAsync(
    'UPDATE categories SET position = CASE id WHEN ? THEN ? ELSE ? END, updated_at = ? WHERE id IN (?, ?)',
    a.id, b.position, a.position, new Date().toISOString(), a.id, b.id,
  );
}
