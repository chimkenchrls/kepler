import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting, setSetting } from '../db/settings';
import { isQuickLogOn, quietFor, restoreQuickLog, turnQuickLogOff, turnQuickLogOn } from './quickLog';

jest.mock('../db/settings');
jest.mock('expo-notifications', () => ({
  AndroidImportance: { LOW: 4 },
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'quick-log'),
  dismissNotificationAsync: jest.fn(async () => {}),
}));

const N = jest.mocked(Notifications);
const getSettingMock = jest.mocked(getSetting);
const permission = (granted: boolean, canAskAgain = true) => ({ granted, canAskAgain }) as unknown as Notifications.NotificationPermissionsStatus;
const db = {} as SQLiteDatabase;

const PRESENT = {
  identifier: 'quick-log',
  content: { title: 'Spent something?', body: 'Tap to log', data: { url: '/entry' }, sticky: true, autoDismiss: false },
  trigger: { channelId: 'quick-log' },
};

beforeEach(() => jest.clearAllMocks());

describe('turnQuickLogOn', () => {
  test('makes the quiet channel first, posts the pinned notification, saves on', async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(true));

    expect(await turnQuickLogOn(db)).toBe('on');

    expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('quick-log', { name: 'Quick log', importance: 4 });
    expect(N.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(N.getPermissionsAsync.mock.invocationCallOrder[0]);
    expect(N.scheduleNotificationAsync).toHaveBeenCalledWith(PRESENT);
    expect(setSetting).toHaveBeenCalledWith(db, 'quick_log', 'on');
  });

  test("refused for good: doesn't ask, posts nothing, setting stays off", async () => {
    N.getPermissionsAsync.mockResolvedValue(permission(false, false));

    expect(await turnQuickLogOn(db)).toBe('blocked');
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(setSetting).not.toHaveBeenCalled();
  });
});

test('turnQuickLogOff takes it off the bar and saves off', async () => {
  await turnQuickLogOff(db);
  expect(N.dismissNotificationAsync).toHaveBeenCalledWith('quick-log');
  expect(setSetting).toHaveBeenCalledWith(db, 'quick_log', 'off');
});

describe('restoreQuickLog', () => {
  test('on and allowed: posts it again', async () => {
    getSettingMock.mockResolvedValue('on');
    N.getPermissionsAsync.mockResolvedValue(permission(true));

    await restoreQuickLog(db);
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(N.scheduleNotificationAsync).toHaveBeenCalledWith(PRESENT);
  });

  test('on but permission taken away: never asks, posts nothing', async () => {
    getSettingMock.mockResolvedValue('on');
    N.getPermissionsAsync.mockResolvedValue(permission(false));

    await restoreQuickLog(db);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  test('never turned on: posts nothing', async () => {
    getSettingMock.mockResolvedValue(null);

    await restoreQuickLog(db);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

test('isQuickLogOn reads the setting', async () => {
  getSettingMock.mockResolvedValueOnce('on');
  expect(await isQuickLogOn(db)).toBe(true);
  getSettingMock.mockResolvedValueOnce('off');
  expect(await isQuickLogOn(db)).toBe(false);
});

test('quietFor: only the quick log notification is silenced', () => {
  expect(quietFor('quick-log')).toBe(true);
  expect(quietFor('evening-reminder')).toBe(false);
});
