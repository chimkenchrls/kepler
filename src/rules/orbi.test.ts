import type { EntryRow } from '../db/entries';
import { buildSummary, toPesos, type SummaryInput } from './orbi';

const entry = (o: Partial<EntryRow>): EntryRow => ({
  id: 'e', kind: 'expense', amount: 10000, date: '2026-12-05', note: null, fee: null, accountId: 'cash', accountName: 'Cash',
  toAccountId: null, toAccountName: null, categoryId: 'food', categoryName: 'Food', categoryIcon: null, ...o,
});

const input = (o: Partial<SummaryInput> = {}): SummaryInput => ({
  today: '2026-12-05', name: null, kind: 'allowance',
  daily: { state: 'ok', today: 45000, spent: 13000, left: 32000, daysLeft: 12, next: '2026-12-17' },
  spending: { budget: null, spent: 0, limits: [] },
  accounts: [], expenseCategories: [{ id: 'food', name: 'Food', archived: 0 }, { id: 'fees', name: 'Fees', archived: 0 }],
  incomeCategories: [], recent: [], ...o,
});

describe('toPesos', () => {
  test('turns centavos into pesos', () => {
    expect(toPesos(8550)).toBe(85.5);
    expect(toPesos(-1)).toBe(-0.01);
  });
});

describe('buildSummary', () => {
  test("gives today's number in pesos", () => {
    expect(buildSummary(input()).today).toEqual({ state: 'ok', left: 320, budget: 450, spent: 130, daysLeft: 12, next: '2026-12-17' });
  });

  test('keeps the other states small', () => {
    expect(buildSummary(input({ daily: { state: 'late', money: 12345, next: '2026-12-01' } })).today).toEqual({ state: 'late', money: 123.45, next: '2026-12-01' });
    expect(buildSummary(input({ daily: { state: 'setup' } })).today).toEqual({ state: 'setup' });
  });

  test('leaves out archived Accounts and Categories and gives balances in pesos', () => {
    const s = buildSummary(input({
      accounts: [{ name: 'GCash', kind: 'ewallet', balance: 150050, archived: 0 }, { name: 'Old', kind: 'bank', balance: 1, archived: 1 }],
      expenseCategories: [{ id: 'food', name: 'Food', archived: 0 }, { id: 'x', name: 'Gone', archived: 1 }],
      incomeCategories: [{ name: 'Salary', archived: 0 }, { name: 'Old', archived: 1 }],
    }));
    expect(s.accounts).toEqual([{ name: 'GCash', kind: 'ewallet', balance: 1500.5 }]);
    expect(s.expenseCategories.map((c) => c.name)).toEqual(['Food']);
    expect(s.incomeCategories).toEqual(['Salary']);
  });

  test('gives the month with limits and Everything else in pesos', () => {
    const spending = { budget: 1000000, spent: 400000, limits: [{ categoryId: 'food', name: 'Food', limit: 300000, spent: 250000 }] };
    expect(buildSummary(input({ spending })).month).toEqual({
      budget: 10000, spent: 4000, limits: [{ category: 'Food', limit: 3000, spent: 2500 }], everythingElse: { limit: 7000, spent: 1500 },
    });
    expect(buildSummary(input()).month).toEqual({ budget: null, spent: 0, limits: [], everythingElse: null });
  });

  test('sums a Category over this month, the last 7 days and the usual week', () => {
    const recent = [
      entry({ date: '2026-12-05', amount: 10000 }), // today
      entry({ date: '2026-11-29', amount: 20000 }), // today-6
      entry({ date: '2026-11-28', amount: 40000 }), // today-7: usual window
      entry({ date: '2026-11-01', amount: 30001 }), // today-34: usual window
      entry({ date: '2026-10-31', amount: 99900 }), // today-35: outside both
      entry({ date: '2026-12-02', kind: 'income', amount: 500000, categoryId: 'salary' }),
      entry({ date: '2026-12-03', kind: 'transfer', amount: 70000, fee: 2500, categoryId: null }),
    ];
    const s = buildSummary(input({ recent }));
    expect(s.expenseCategories).toEqual([
      { name: 'Food', thisMonth: 100, last7: 300, usualWeek: 175 }, // (400 + 300.01) / 4, to the centavo
      { name: 'Fees', thisMonth: 25, last7: 25, usualWeek: 0 },
    ]);
  });
});
