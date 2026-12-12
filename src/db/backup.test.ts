import type { SQLiteDatabase } from 'expo-sqlite';

import { restoreBackup, writeBackup } from './backup';
import { getSetting, setSetting } from './settings';

const mockSwap = jest.fn();
jest.mock('expo-sqlite', () => ({ backupDatabaseAsync: (...a: unknown[]) => mockSwap(...a) }));
jest.mock('expo-file-system', () => ({ File: class { create() {} async write() {} }, Paths: {} }));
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

describe('restoreBackup keeps this phone\'s reminder choice', () => {
  it.each([['on', 'on'], ['off', 'off'], [null, 'off']])('live %p: writes %p before the swap', async (liveValue, written) => {
    const backupSettings = new Map<string, string>([['reminder', 'on']]);
    (getSetting as jest.Mock).mockImplementation(async (d) => (d === live ? liveValue : null));
    (setSetting as jest.Mock).mockImplementation(async (d, k, v) => { if (d === backup) backupSettings.set(k, v); });
    let atSwap: string | undefined;
    mockSwap.mockImplementation(async () => { atSwap = backupSettings.get('reminder'); });
    await restoreBackup(live, backup);
    expect(atSwap).toBe(written);
  });
});

describe('writeBackup counts as a Backup only once it is done', () => {
  it.each([['2026-11-01T00:00:00.000Z'], [null]])('last Backup %p', async (before) => {
    let last = before;
    let inFile: string | null = null;
    (getSetting as jest.Mock).mockImplementation(async () => last);
    (setSetting as jest.Mock).mockImplementation(async (_d, _k, v) => { last = v; });
    const db = {
      serializeAsync: async () => { inFile = last; return new Uint8Array(); },
      runAsync: async () => { last = null; },
    } as unknown as SQLiteDatabase;
    const { done } = await writeBackup(db);
    expect(inFile).toMatch(/^20\d\d-/); // the file knows when it was made
    expect(inFile).not.toBe(before);
    expect(last).toBe(before); // but a cancelled share leaves the old date
    await done();
    expect(last).toBe(inFile);
  });
});
