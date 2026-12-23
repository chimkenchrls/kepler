import type { SQLiteDatabase } from 'expo-sqlite';

import { loadDaily } from './daily';
import { getSetting } from './settings';

jest.mock('./settings');
jest.mock('./entries', () => ({ listEntries: async () => [] }));
jest.mock('./accounts', () => ({ listAccounts: async () => [{ id: 'c', archived: 0, inDaily: 1 }] }));
jest.mock('../rules/balance', () => ({ currentBalance: () => 850000 }));

// Pay came on December 13.
const db = { getFirstAsync: async (sql: string) => (sql.includes('MAX(date)') ? { last: '2026-12-13' } : { id: 'salary' }) } as unknown as SQLiteDatabase;
const next = async (settings: Record<string, string>) => {
  jest.mocked(getSetting).mockImplementation(async (_db, key) => settings[key] ?? null);
  return (await loadDaily(db, '2026-12-13')).daily;
};

test('the saved paydays reach Safe to spend', async () => {
  expect(await next({ cycle_category: 'salary', cycle_every: 'twice', paydays: '15,30' })).toMatchObject({ next: '2026-12-30' });
  expect(await next({ cycle_category: 'salary', paydays: '25' })).toMatchObject({ next: '2026-12-25' });
});

test('without paydays, or with ones for another frequency, nothing changes', async () => {
  expect(await next({ cycle_category: 'salary', cycle_every: 'twice' })).toMatchObject({ next: '2026-12-28' });
  expect(await next({ cycle_category: 'salary', cycle_every: 'twice', paydays: '25' })).toMatchObject({ next: '2026-12-28' });
  expect(await next({ cycle_category: 'salary', cycle_every: 'weekly', paydays: '15,30' })).toMatchObject({ next: '2026-12-20' });
});
