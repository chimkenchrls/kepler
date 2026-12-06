import type { SQLiteDatabase } from 'expo-sqlite';

import { restoreBackup } from './backup';
import { getSetting, setSetting } from './settings';

const mockSwap = jest.fn();
jest.mock('expo-sqlite', () => ({ backupDatabaseAsync: (...a: unknown[]) => mockSwap(...a) }));
jest.mock('expo-file-system', () => ({ File: class {}, Paths: {} }));
jest.mock('./migrations', () => ({ migrate: jest.fn() }));
jest.mock('./settings');

const live = {} as SQLiteDatabase;
const backup = { closeAsync: jest.fn() } as unknown as SQLiteDatabase;

describe('restoreBackup keeps this phone\'s Orbi choice', () => {
  it.each([
    ['on', 'on', 'on'], ['on', 'off', 'on'], [null, 'on', 'off'], [null, 'off', 'off'],
  ])('live %p, Backup says %p: writes %p before the swap', async (liveValue, backupValue, written) => {
    const backupSettings = new Map<string, string>([['orbi', backupValue as string]]);
    (getSetting as jest.Mock).mockImplementation(async (d) => (d === live ? liveValue : null));
    (setSetting as jest.Mock).mockImplementation(async (d, k, v) => { if (d === backup) backupSettings.set(k, v); });
    let atSwap: string | undefined;
    mockSwap.mockImplementation(async () => { atSwap = backupSettings.get('orbi'); });
    await restoreBackup(live, backup);
    expect(atSwap).toBe(written);
  });
});
