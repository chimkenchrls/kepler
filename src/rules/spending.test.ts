import type { EntryRow } from '../db/entries';
import { spentIn, spentOn } from './budget';
import { entriesIn, percent, topShares, whereItWent, type SpendingLine } from './spending';

const entry = (o: Partial<EntryRow>): EntryRow => ({
  id: 'e', kind: 'expense', amount: 10000, date: '2026-12-05', note: null, fee: null, accountId: 'cash', accountName: 'Cash',
  toAccountId: null, toAccountName: null, categoryId: 'food', categoryName: 'Food', categoryIcon: 'food', ...o,
});
const transport = { categoryId: 'transport', categoryName: 'Transport', categoryIcon: 'transport' };
const transfer = (o: Partial<EntryRow>) =>
  entry({ kind: 'transfer', amount: 500000, toAccountId: 'gcash', toAccountName: 'GCash', categoryId: null, categoryName: null, categoryIcon: null, ...o });
const income = entry({ id: 'inc', kind: 'income', amount: 1000000, categoryId: 'salary', categoryName: 'Salary' });
const fees = { id: 'fees', name: 'Fees', icon: 'fees' };
const line = (name: string, share: number): SpendingLine => ({ categoryId: name, name, icon: null, amount: 1, share });

describe('whereItWent', () => {
  test('groups Expenses by Category, biggest first, with shares', () => {
    const { total, lines } = whereItWent([entry({ amount: 600000 }), entry({ ...transport, amount: 290000 }), entry({ amount: 20000 })], fees);
    expect(total).toBe(910000);
    expect(lines.map((l) => [l.categoryId, l.name, l.icon, l.amount])).toEqual([['food', 'Food', 'food', 620000], ['transport', 'Transport', 'transport', 290000]]);
    expect(lines[0].share).toBeCloseTo(620000 / 910000);
  });

  test('counts Transfer fees under Fees and ignores Income and the amount moved', () => {
    expect(whereItWent([transfer({ fee: 1500 }), income, entry({ amount: 10000 })], fees)).toEqual({
      total: 11500,
      lines: [
        { categoryId: 'food', name: 'Food', icon: 'food', amount: 10000, share: 10000 / 11500 },
        { categoryId: 'fees', name: 'Fees', icon: 'fees', amount: 1500, share: 1500 / 11500 },
      ],
    });
  });

  test('adds Expenses filed under Fees to the fee total', () => {
    const { lines } = whereItWent([entry({ categoryId: 'fees', categoryName: 'Fees', amount: 2000 }), transfer({ fee: 1500 })], fees);
    expect(lines.map((l) => [l.categoryId, l.amount])).toEqual([['fees', 3500]]);
  });

  test('leaves out zero spending and an empty month', () => {
    expect(whereItWent([income, transfer({})], fees)).toEqual({ total: 0, lines: [] });
    expect(whereItWent([], fees)).toEqual({ total: 0, lines: [] });
  });

  test('keeps archived Categories with spending', () => {
    // listEntries returns archived Categories' names like any other
    expect(whereItWent([entry({ categoryId: 'old', categoryName: 'Old gym', amount: 5000 })], fees).lines[0].name).toBe('Old gym');
  });

  test('breaks ties by name', () => {
    const { lines } = whereItWent([entry({ ...transport, amount: 5000 }), entry({ amount: 5000 })], fees);
    expect(lines.map((l) => l.name)).toEqual(['Food', 'Transport']);
  });

  test('agrees with the Budget tab', () => {
    const entries = [
      entry({ amount: 123456 }), entry({ ...transport, amount: 7890 }), entry({ categoryId: 'fees', categoryName: 'Fees', amount: 300 }),
      transfer({ fee: 1500 }), transfer({ fee: null }), income, entry({ categoryId: 'untracked', categoryName: 'Untracked', amount: 999 }),
    ];
    const { total, lines } = whereItWent(entries, fees);
    expect(total).toBe(spentIn(entries));
    for (const l of lines) expect(l.amount).toBe(spentOn(entries, l.categoryId, 'fees'));
    expect(lines.reduce((s, l) => s + l.amount, 0)).toBe(total);
  });
});

describe('entriesIn', () => {
  test("returns the Category's Expenses in the given order", () => {
    const entries = [entry({ id: 'a' }), entry({ id: 'b', ...transport }), income, entry({ id: 'c' })];
    expect(entriesIn(entries, 'food', 'fees').map((e) => e.id)).toEqual(['a', 'c']);
  });

  test('for Fees, returns Transfers with a fee and Expenses under Fees, not Transfers without one', () => {
    const entries = [transfer({ id: 't1', fee: 1500 }), transfer({ id: 't2' }), entry({ id: 'x', categoryId: 'fees' }), entry({ id: 'f' })];
    expect(entriesIn(entries, 'fees', 'fees').map((e) => e.id)).toEqual(['t1', 'x']);
  });
});

describe('percent', () => {
  test('rounds to whole percent', () => {
    expect(percent(0.384)).toBe('38%');
    expect(percent(1)).toBe('100%');
  });

  test('says <1% for a sliver and 0% for nothing', () => {
    expect(percent(20 / 16200)).toBe('<1%');
    expect(percent(0.004)).toBe('<1%');
    expect(percent(0)).toBe('0%');
  });
});

describe('topShares', () => {
  test('joins the top three', () => {
    expect(topShares([line('Food', 0.38), line('Transport', 0.18), line('Shopping', 0.15), line('Load', 0.1)])).toBe('Food 38% · Transport 18% · Shopping 15%');
  });

  test('uses fewer when there are fewer, and empty for none', () => {
    expect(topShares([line('Food', 1)])).toBe('Food 100%');
    expect(topShares([])).toBe('');
  });
});
