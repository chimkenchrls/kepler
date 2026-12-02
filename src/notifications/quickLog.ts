// The pinned, silent "Tap to log" notification (spec: docs/superpowers/specs/2026-12-02-quick-log-notification-design.md).
// Whether it's on lives in settings, not the notification bar: a swiped-away notification would otherwise read as Off.
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting, setSetting } from '../db/settings';
import { allowNotifications } from './permission';

export const QUICK_LOG_ID = 'quick-log';
const CHANNEL = 'quick-log';

export async function isQuickLogOn(db: SQLiteDatabase): Promise<boolean> {
  return (await getSetting(db, 'quick_log')) === 'on';
}

// Same identifier every time, so posting again replaces it instead of stacking a second one.
function present() {
  return Notifications.scheduleNotificationAsync({
    identifier: QUICK_LOG_ID,
    content: { title: 'Spent something?', body: 'Tap to log', data: { url: '/entry' }, sticky: true, autoDismiss: false },
    trigger: { channelId: CHANNEL },
  });
}

/** Posts it now and remembers it's on; 'blocked' (and stays off) when notifications aren't allowed. */
export async function turnQuickLogOn(db: SQLiteDatabase): Promise<'on' | 'blocked'> {
  // LOW importance: no sound and no pop-down.
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Quick log', importance: AndroidImportance.LOW });
  if (!(await allowNotifications())) return 'blocked';
  await present();
  await setSetting(db, 'quick_log', 'on');
  return 'on';
}

export async function turnQuickLogOff(db: SQLiteDatabase): Promise<void> {
  await Notifications.dismissNotificationAsync(QUICK_LOG_ID);
  await setSetting(db, 'quick_log', 'off');
}

/** On each open: puts it back if it's on. Never prompts; if permission was taken away it quietly does nothing. */
export async function restoreQuickLog(db: SQLiteDatabase): Promise<void> {
  if (!(await isQuickLogOn(db))) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await present();
}

/** The root handler shows this one with no sound and no banner. */
export function quietFor(identifier: string): boolean {
  return identifier === QUICK_LOG_ID;
}
