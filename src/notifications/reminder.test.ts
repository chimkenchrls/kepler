import * as Notifications from 'expo-notifications';

import { isReminderOn, REMINDER_ID, turnReminderOff, turnReminderOn } from './reminder';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'evening-reminder'),
  getAllScheduledNotificationsAsync: jest.fn(),
}));

const N = jest.mocked(Notifications);
const permission = (granted: boolean, canAskAgain = true) => ({ granted, canAskAgain }) as unknown as Notifications.NotificationPermissionsStatus;

beforeEach(() => jest.clearAllMocks());

describe('turnReminderOn', () => {
  test('makes the channel first, then schedules 9 PM every day under one id', async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(true));

    expect(await turnReminderOn()).toBe('on');

    expect(N.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(N.getPermissionsAsync.mock.invocationCallOrder[0]);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REMINDER_ID);
    expect(N.cancelScheduledNotificationAsync.mock.invocationCallOrder[0]).toBeLessThan(N.scheduleNotificationAsync.mock.invocationCallOrder[0]);
    expect(N.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: REMINDER_ID,
      content: { title: 'Did you log all your cash today?', body: 'Tap to check your Entries.', data: { url: '/entries' } },
      trigger: { type: 'daily', hour: 21, minute: 0, channelId: 'reminders' },
    });
  });

  test('asks when it may, and schedules once allowed', async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(false));
    N.requestPermissionsAsync.mockResolvedValue(permission(true));

    expect(await turnReminderOn()).toBe('on');
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  test('refused at the prompt: blocked, nothing scheduled', async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(false));
    N.requestPermissionsAsync.mockResolvedValue(permission(false));

    expect(await turnReminderOn()).toBe('blocked');
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  test("refused for good: doesn't ask again, blocked, nothing scheduled", async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(false, false));

    expect(await turnReminderOn()).toBe('blocked');
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

test('isReminderOn reads what the phone has scheduled', async () => {
  N.getAllScheduledNotificationsAsync.mockResolvedValueOnce([{ identifier: REMINDER_ID }] as Notifications.NotificationRequest[]);
  expect(await isReminderOn()).toBe(true);
  N.getAllScheduledNotificationsAsync.mockResolvedValueOnce([]);
  expect(await isReminderOn()).toBe(false);
});

test('turnReminderOff cancels the reminder', async () => {
  await turnReminderOff();
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(REMINDER_ID);
});
