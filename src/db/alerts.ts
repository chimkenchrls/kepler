import type { SQLiteDatabase } from 'expo-sqlite';

import { type Alert, listAlerts } from '../rules/alerts';
import { lastBackupLabel, needsBackupNudge } from '../rules/backup';
import { overLines } from '../rules/budget';
import { monthOf, today } from '../rules/dates';
import { getBackupStatus } from './backup';
import { monthSpending } from './budget';
import { loadDaily } from './daily';
import { pendingUpdate } from './update';

/** Today's alerts, worked out fresh from the database; nothing is stored. */
export async function loadAlerts(db: SQLiteDatabase, now: Date = new Date()): Promise<Alert[]> {
  const date = today(now);
  const [{ daily, kind }, spending, backup, update] = await Promise.all([loadDaily(db, date), monthSpending(db, monthOf(date)), getBackupStatus(db), pendingUpdate(db)]);
  return listAlerts({
    daily,
    kind,
    over: overLines(spending),
    backup: { nudge: !!backup && needsBackupNudge(backup, now), label: lastBackupLabel(backup?.lastBackup ?? null, now) },
    update,
  });
}
