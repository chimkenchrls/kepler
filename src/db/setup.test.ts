import type { SQLiteDatabase } from 'expo-sqlite';

import { addAccount, listAccounts, updateAccount } from './accounts';
import { getSetting } from './settings';
import { needsSetup, saveMoney } from './setup';

jest.mock('./settings');
jest.mock('./accounts', () => ({ listAccounts: jest.fn(), addAccount: jest.fn(), updateAccount: jest.fn() }));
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

test('saveMoney fills the Cash already there and adds the rest as Spending Accounts', async () => {
  const db = {} as SQLiteDatabase;
  const old = { id: 'old', name: 'Old GCash', kind: 'gcash', startingBalance: 0, inDaily: 1, archived: 1 };
  const cash = { id: 'c', name: 'Cash', kind: 'cash', startingBalance: 0, inDaily: 1, archived: 0 };
  jest.mocked(listAccounts).mockResolvedValue([cash, old] as never);
  await saveMoney(db, [{ name: 'Cash', kind: 'cash', startingBalance: 50000 }, { name: 'GCash', kind: 'gcash', startingBalance: 750000 }]);
  expect(jest.mocked(updateAccount).mock.calls).toEqual([[db, { ...cash, startingBalance: 50000 }]]);
  expect(jest.mocked(addAccount).mock.calls).toEqual([[db, { name: 'GCash', kind: 'gcash', startingBalance: 750000, inDaily: 1 }]]);
});
