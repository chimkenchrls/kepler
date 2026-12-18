// The 9 PM "did you log your spending?" nudge (specs: docs/superpowers/specs/2026-12-02-evening-reminder-design.md,
// docs/superpowers/specs/2026-12-12-smart-reminder-design.md). It only fires on days that don't count toward the streak yet.
// Whether it's on lives in settings; the next 7 nights are scheduled one by one and redone on open, on leaving the app, and on turn-on.
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting, setSetting } from '../db/settings';
import { loadStreak } from '../db/streak';
import { today, toLocalDate } from '../rules/dates';
import { REMINDER_HOUR, reminderNights } from '../rules/reminder';
import { allowNotifications } from './permission';

const REMINDER_ID = 'evening-reminder'; // the old daily one; each night is `${REMINDER_ID}-YYYY-MM-DD`
const CHANNEL = 'reminders';

export async function isReminderOn(db: SQLiteDatabase): Promise<boolean> {
  return (await getSetting(db, 'reminder')) === 'on';
}

// Cancels every evening reminder except the ids in `keep`.
async function cancelOthers(keep: string[] = []) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((n) => n.identifier.startsWith(REMINDER_ID) && !keep.includes(n.identifier)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

function makeChannel() {
  return Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Evening reminder', importance: AndroidImportance.DEFAULT });
}

// Refreshes queue up: one's cancel-all would otherwise wipe nights another just scheduled (open + leaving in quick succession).
let queue: Promise<unknown> = Promise.resolve();

/** Redoes the next 7 nights from the current streak. Never prompts; if permission was taken away it quietly does nothing. */
export function refreshReminder(db: SQLiteDatabase, now: Date = new Date()): Promise<void> {
  const run = queue.catch(() => {}).then(() => refresh(db, now)); // a failed earlier refresh doesn't block this one
  queue = run;
  return run;
}

async function refresh(db: SQLiteDatabase, now: Date): Promise<void> {
  // Upgrading from 1.0.1, which only kept the daily reminder on the phone: carry it over.
  if ((await getSetting(db, 'reminder')) === null) {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    if (scheduled.some((n) => n.identifier === REMINDER_ID)) await setSetting(db, 'reminder', 'on');
  }
  if (!(await isReminderOn(db))) return cancelOthers();
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  const { days, todayCounts } = await loadStreak(db, today(now));
  await makeChannel();
  // Schedule first (the same id replaces its old one), then drop the rest, so there's never a window with no nights.
  const kept: string[] = [];
  for (const { date, title, body } of reminderNights(now, todayCounts, days)) {
    const id = `${REMINDER_ID}-${date}`;
    const at = toLocalDate(date);
    at.setHours(REMINDER_HOUR, 0);
    kept.push(id);
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, data: { url: '/' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
  await cancelOthers(kept);
}

/** Turns it on and schedules the nights; 'blocked' (and stays off) when notifications aren't allowed. */
export async function turnReminderOn(db: SQLiteDatabase): Promise<'on' | 'blocked'> {
  // Android 13+ only shows the permission prompt once a channel exists.
  await makeChannel();
  if (!(await allowNotifications())) return 'blocked';
  await setSetting(db, 'reminder', 'on');
  await refreshReminder(db);
  return 'on';
}

export async function turnReminderOff(db: SQLiteDatabase): Promise<void> {
  await setSetting(db, 'reminder', 'off');
  await refreshReminder(db); // off: the refresh cancels every night, through the queue
}
