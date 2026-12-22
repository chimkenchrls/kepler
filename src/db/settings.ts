import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

// Small settings live in the database, not AsyncStorage, so a Backup holds them too.
export type SettingKey = 'last_backup' | 'last_used_account' | 'cycle_kind' | 'cycle_category' | 'cycle_every' | 'paydays' | 'allowance_since'
  | 'untracked_expense' | 'untracked_income' | 'quick_log' | 'setup_done' | 'name' | 'theme' | 'app_lock' | 'hide_balances'
  | 'install_id' | 'orbi_line' | 'orbi' | 'orbi_messages' | 'tour' | 'latest_version'
  | 'no_spend_days' | 'streak_best' | 'planets' | 'streak_cheered' | 'outfit' | 'streak_on_home' | 'reminder';

export async function getSetting(db: SQLiteDatabase, key: SettingKey) {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: SettingKey, value: string) {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO settings (id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    randomUUID(), key, value, now,
  );
}
