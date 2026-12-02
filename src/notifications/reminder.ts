// The 9 PM "did you log your cash?" nudge (spec: docs/superpowers/specs/2026-12-02-evening-reminder-design.md).
// The phone keeps the schedule; whether it's on is read back from the phone, so nothing is stored.
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

export const REMINDER_ID = 'evening-reminder';
const CHANNEL = 'reminders';

export async function isReminderOn(): Promise<boolean> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.some((n) => n.identifier === REMINDER_ID);
}

/** Schedules the reminder for 21:00 daily; 'blocked' when notifications aren't allowed. */
export async function turnReminderOn(): Promise<'on' | 'blocked'> {
  // Android 13+ only shows the permission prompt once a channel exists.
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Evening reminder', importance: AndroidImportance.DEFAULT });
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return 'blocked';
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID); // turning it on twice keeps one reminder
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: 'Did you log all your cash today?', body: 'Tap to check your Entries.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 21, minute: 0, channelId: CHANNEL },
  });
  return 'on';
}

export async function turnReminderOff(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
}
