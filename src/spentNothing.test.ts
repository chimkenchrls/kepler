import { performAndroidHapticsAsync } from 'expo-haptics';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Alert } from 'react-native';

import { spendNothing } from './db/streak';
import { today } from './rules/dates';
import { spentNothing } from './spentNothing';

jest.mock('./db/streak', () => ({ spendNothing: jest.fn() }));
jest.mock('expo-haptics', () => ({ AndroidHaptics: { Confirm: 'confirm' }, performAndroidHapticsAsync: jest.fn(async () => {}) }));

const db = {} as SQLiteDatabase;
const onSaved = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

test('saves today, buzzes, then reloads', async () => {
  await spentNothing(db, onSaved);
  expect(spendNothing).toHaveBeenCalledWith(db, today());
  expect(performAndroidHapticsAsync).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledTimes(1);
});

test("says so when it can't be saved, with no buzz", async () => {
  jest.mocked(spendNothing).mockRejectedValueOnce(new Error('disk full'));
  await spentNothing(db, onSaved);
  expect(Alert.alert).toHaveBeenCalledWith("Couldn't save", 'disk full');
  expect(performAndroidHapticsAsync).not.toHaveBeenCalled();
  expect(onSaved).not.toHaveBeenCalled();
});
