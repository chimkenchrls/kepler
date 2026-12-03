import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting } from './settings';
import { needsSetup } from './setup';

jest.mock('./settings');
const getSettingMock = jest.mocked(getSetting);
const withEntries = (any: boolean) => ({ getFirstAsync: async () => (any ? { 1: 1 } : null) }) as unknown as SQLiteDatabase;

describe('needsSetup', () => {
  it('is true on a fresh install: never done, no Entries', async () => {
    getSettingMock.mockResolvedValue(null);
    expect(await needsSetup(withEntries(false))).toBe(true);
  });

  it('is false once finished or skipped', async () => {
    getSettingMock.mockResolvedValue('yes');
    expect(await needsSetup(withEntries(false))).toBe(false);
  });

  it('is false for someone who already has Entries, e.g. after a Restore', async () => {
    getSettingMock.mockResolvedValue(null);
    expect(await needsSetup(withEntries(true))).toBe(false);
  });
});
