import { File, Paths } from 'expo-file-system';
import { type SQLiteDatabase } from 'expo-sqlite';

import { today } from '../rules/dates';
import { entriesToCsv } from '../rules/export';
import { listEntries } from './entries';

/** Writes every Entry as CSV into a dated file in the cache. */
export async function writeExport(db: SQLiteDatabase) {
  const entries = await listEntries(db, { start: '0000-01-01', end: '9999-12-31' });
  const fees = await db.getFirstAsync<{ name: string }>('SELECT name FROM categories WHERE built_in = 1');
  const file = new File(Paths.cache, `kepler-entries-${today(new Date())}.csv`);
  file.create({ overwrite: true });
  await file.write(entriesToCsv(entries, fees?.name ?? 'Fees'));
  return file;
}
