import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting, setSetting } from '../db/settings';
import { isReminderOn, refreshReminder, turnReminderOff, turnReminderOn } from './reminder';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  getAllScheduledNotificationsAsync: jest.fn(),
}));
jest.mock('../db/settings');
jest.mock('../db/streak', () => ({ loadStreak: jest.fn(async () => ({ days: 12, todayCounts: false })) }));

const N = jest.mocked(Notifications);
const db = {} as SQLiteDatabase;
const now = new Date('2026-12-12T15:00');
const settings = new Map<string, string>();
const permission = (granted: boolean, canAskAgain = true) => ({ granted, canAskAgain }) as unknown as Notifications.NotificationPermissionsStatus;
const scheduled = (...ids: string[]) => N.getAllScheduledNotificationsAsync.mockResolvedValue(ids.map((identifier) => ({ identifier })) as Notifications.NotificationRequest[]);

beforeEach(() => {
  jest.clearAllMocks();
  settings.clear();
  scheduled();
  (getSetting as jest.Mock).mockImplementation(async (_db, key) => settings.get(key) ?? null);
  (setSetting as jest.Mock).mockImplementation(async (_db, key, value) => { settings.set(key, value); });
});

describe('refreshReminder', () => {
  test('on and allowed: schedules 7 nights, then clears only the old evening reminders not among them', async () => {
    settings.set('reminder', 'on');
    N.getPermissionsAsync.mockResolvedValue(permission(true));
    scheduled('evening-reminder-2026-12-11', 'evening-reminder-2026-12-13', 'quick-log');

    await refreshReminder(db, now);

    expect(N.scheduleNotificationAsync.mock.invocationCallOrder[6]).toBeLessThan(N.cancelScheduledNotificationAsync.mock.invocationCallOrder[0]);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('evening-reminder-2026-12-11');
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(7);
    expect(N.scheduleNotificationAsync.mock.calls[0][0]).toEqual({
      identifier: 'evening-reminder-2026-12-12',
      content: { title: 'Keep your 12-day streak', body: "Log today's spending.", data: { url: '/' } },
      trigger: { type: 'date', date: new Date(2026, 11, 12, 21, 0), channelId: 'reminders' },
    });
  });

  test('upgrade: no setting but the old daily one is scheduled turns it on and replaces it', async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(true));
    scheduled('evening-reminder');

    await refreshReminder(db, now);

    expect(settings.get('reminder')).toBe('on');
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('evening-reminder');
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(7);
  });

  test('no setting and nothing scheduled: stays off, writes nothing', async () => {
    await refreshReminder(db, now);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(setSetting).not.toHaveBeenCalled();
  });

  test('off: cancels every evening reminder and schedules nothing', async () => {
    settings.set('reminder', 'off');
    N.getPermissionsAsync.mockResolvedValue(permission(true));
    scheduled('evening-reminder-2026-12-13', 'quick-log');
    await refreshReminder(db, now);
    expect(N.cancelScheduledNotificationAsync.mock.calls).toEqual([['evening-reminder-2026-12-13']]);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  test('makes the channel before scheduling, in case this phone never had it', async () => {
    settings.set('reminder', 'on');
    N.getPermissionsAsync.mockResolvedValue(permission(true));
    await refreshReminder(db, now);
    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('reminders', { name: 'Evening reminder', importance: 5 });
    expect(N.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(N.scheduleNotificationAsync.mock.invocationCallOrder[0]);
  });

  test('on but permission taken away: never asks, schedules nothing, stays on', async () => {
    settings.set('reminder', 'on');
    N.getPermissionsAsync.mockResolvedValue(permission(false));

    await refreshReminder(db, now);

    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(settings.get('reminder')).toBe('on');
  });
});

describe('refreshReminder overlap', () => {
  test('two overlapping calls run one after the other', async () => {
    settings.set('reminder', 'on');
    N.getPermissionsAsync.mockResolvedValue(permission(true));
    scheduled('evening-reminder-2026-12-11');
    const log: string[] = [];
    N.cancelScheduledNotificationAsync.mockImplementation(async () => { log.push('cancel'); });
    N.scheduleNotificationAsync.mockImplementation(async () => { log.push('schedule'); return 'id'; });

    await Promise.all([refreshReminder(db, now), refreshReminder(db, now)]);

    expect(log).toEqual([...Array(7).fill('schedule'), 'cancel', ...Array(7).fill('schedule'), 'cancel']);
  });
});

describe('turnReminderOn', () => {
  test('makes the channel first, then saves on and schedules 7 nights', async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(true));

    expect(await turnReminderOn(db)).toBe('on');

    expect(N.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(N.getPermissionsAsync.mock.invocationCallOrder[0]);
    expect(settings.get('reminder')).toBe('on');
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(7);
  });

  test('asks when it may, and turns on once allowed', async () => {
    N.getPermissionsAsync.mockResolvedValueOnce(permission(false)).mockResolvedValue(permission(true)); // granted by the time refresh looks
    N.requestPermissionsAsync.mockResolvedValue(permission(true));

    expect(await turnReminderOn(db)).toBe('on');
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(7);
  });

  test('refused at the prompt: blocked, nothing scheduled or saved', async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(false));
    N.requestPermissionsAsync.mockResolvedValue(permission(false));

    expect(await turnReminderOn(db)).toBe('blocked');
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(settings.has('reminder')).toBe(false);
  });

  test("refused for good: doesn't ask again, blocked, nothing scheduled or saved", async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(false, false));

    expect(await turnReminderOn(db)).toBe('blocked');
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(settings.has('reminder')).toBe(false);
  });
});

test('turnReminderOff saves off and cancels every evening reminder through the refresh', async () => {
  N.getPermissionsAsync.mockResolvedValue(permission(true));
  scheduled('evening-reminder-2026-12-12', 'evening-reminder-2026-12-13', 'quick-log');

  await turnReminderOff(db);

  expect(settings.get('reminder')).toBe('off');
  expect(N.cancelScheduledNotificationAsync.mock.calls).toEqual([['evening-reminder-2026-12-12'], ['evening-reminder-2026-12-13']]);
});

test('isReminderOn is true only for on', async () => {
  expect(await isReminderOn(db)).toBe(false);
  settings.set('reminder', 'off');
  expect(await isReminderOn(db)).toBe(false);
  settings.set('reminder', 'on');
  expect(await isReminderOn(db)).toBe(true);
});
