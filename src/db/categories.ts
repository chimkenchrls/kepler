import type { SQLiteDatabase } from 'expo-sqlite';

export type Category = { id: string; name: string };

/** Active Categories of one type, in list order. */
export function listCategories(db: SQLiteDatabase, type: 'expense' | 'income') {
  return db.getAllAsync<Category>(
    'SELECT id, name FROM categories WHERE type = ? AND archived = 0 ORDER BY position',
    type,
  );
}
