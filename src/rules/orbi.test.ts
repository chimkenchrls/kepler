import type { EntryRow } from '../db/entries';
import { validateEntry } from './entries';
import { buildSummary, findEntries, lookupRange, proposalCards, proposalToForm, singleFlight, toPesos, totals, type SummaryInput } from './orbi';

const entry = (o: Partial<EntryRow>): EntryRow => ({
  id: 'e', kind: 'expense', amount: 10000, date: '2026-12-05', note: null, fee: null, accountId: 'cash', accountName: 'Cash',
  toAccountId: null, toAccountName: null, categoryId: 'food', categoryName: 'Food', categoryIcon: null, ...o,
});

const input = (o: Partial<SummaryInput> = {}): SummaryInput => ({
  today: '2026-12-05', name: null, kind: 'allowance',
  daily: { state: 'ok', today: 45000, spent: 13000, left: 32000, daysLeft: 12, next: '2026-12-17' },
  spending: { budget: null, spent: 0, limits: [] },
  accounts: [], expenseCategories: [{ id: 'food', name: 'Food', archived: 0, builtIn: 0 }, { id: 'fees', name: 'Fees', archived: 0, builtIn: 1 }],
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
      expenseCategories: [{ id: 'food', name: 'Food', archived: 0, builtIn: 0 }, { id: 'x', name: 'Gone', archived: 1, builtIn: 0 }],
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

describe('buildSummary with a renamed Fees Category', () => {
  test('still counts a Transfer Fee under it', () => {
    const recent = [entry({ date: '2026-12-03', kind: 'transfer', amount: 70000, fee: 2500, categoryId: null })];
    const s = buildSummary(input({ expenseCategories: [{ id: 'fees', name: 'Charges', archived: 0, builtIn: 1 }], recent }));
    expect(s.expenseCategories).toEqual([{ name: 'Charges', thisMonth: 25, last7: 25, usualWeek: 0 }]);
  });
});

describe('lookupRange', () => {
  test('accepts a sane range', () => {
    expect(lookupRange({ from: '2026-11-01', to: '2026-11-30' })).toEqual({ from: '2026-11-01', to: '2026-11-30' });
  });
  test('rejects bad ranges', () => {
    expect(lookupRange({ from: '2026-01-01', to: '2027-01-03' })).toHaveProperty('error');
    expect(lookupRange({ from: '11/01/2026', to: '2026-11-30' })).toHaveProperty('error');
    expect(lookupRange({ from: '2026-11-30', to: '2026-11-01' })).toHaveProperty('error');
    expect(lookupRange({ from: '2026-02-31', to: '2026-03-05' })).toHaveProperty('error');
    expect(lookupRange({})).toHaveProperty('error');
  });
});

describe('findEntries', () => {
  test('caps the list at 30 but counts and totals every match, newest first', () => {
    const rows = Array.from({ length: 100 }, (_, i) => entry({ id: `e${i}`, amount: 1000, date: `2026-12-${String((i % 28) + 1).padStart(2, '0')}` }));
    const r = findEntries(rows, {});
    expect(r.count).toBe(100);
    expect(r.totals).toEqual({ expense: 1000, income: 0, transfer: 0 });
    expect(r.entries).toHaveLength(30);
    expect(r.entries[0].date >= r.entries[29].date).toBe(true);
  });
  test('totals each kind apart, never mixed', () => {
    const rows = [entry({ amount: 10000 }), entry({ kind: 'income', amount: 50000 }), entry({ kind: 'transfer', amount: 20000, fee: 500 })];
    const r = findEntries(rows, {});
    expect(r.totals).toEqual({ expense: 100, income: 500, transfer: 200 });
    expect(r).not.toHaveProperty('total');
  });
  test('matches text in the note case-insensitively, and an Account on either side', () => {
    const rows = [
      entry({ note: '7-Eleven snacks' }),
      entry({ kind: 'transfer', accountName: 'Cash', toAccountName: 'GCash', categoryName: null, categoryId: null }),
      entry({ note: 'jeep' }),
    ];
    expect(findEntries(rows, { text: '7-eleven' }).count).toBe(1);
    expect(findEntries(rows, { account: 'GCash' }).entries[0].kind).toBe('transfer');
    expect(findEntries(rows, { kind: 'expense', category: 'food' }).count).toBe(2);
  });
});

describe('totals', () => {
  const rows = [
    entry({ amount: 10000 }),
    entry({ amount: 5000, categoryName: 'Rent' }),
    entry({ kind: 'transfer', amount: 100000, fee: 1500, categoryId: null, categoryName: null }),
    entry({ kind: 'income', amount: 900000, categoryName: 'Salary' }),
  ];
  test('groups Expenses by Category, with Transfer Fees under the Fees Category, ignoring Income', () => {
    const t = totals(rows, { by: 'category' }, 'Charges');
    expect(t.total).toBe(165);
    expect(t.groups).toEqual([{ key: 'Food', amount: 100 }, { key: 'Rent', amount: 50 }, { key: 'Charges', amount: 15 }]);
  });
  test('can total Income by day', () => {
    expect(totals(rows, { kind: 'income', by: 'day' }, 'Fees')).toEqual({ total: 9000, groups: [{ key: '2026-12-05', amount: 9000 }] });
  });
});

describe('proposalToForm', () => {
  const names = {
    expense: [{ id: 'food', name: 'Food' }],
    income: [{ id: 'salary', name: 'Salary' }],
    accounts: [{ id: 'gcash', name: 'GCash' }],
  };
  const p = { kind: 'expense' as const, amount: 85.5, date: '2026-12-05', account: 'gcash', category: 'FOOD' };
  test('matches names case-insensitively and formats the amount', () => {
    expect(proposalToForm(p, names)).toMatchObject({ accountId: 'gcash', categoryId: 'food', amountText: '85.50', note: '' });
  });
  test('an unknown or archived Category gets no id, so it cannot be saved', () => {
    const form = proposalToForm({ ...p, category: 'Gone' }, names);
    expect(form.categoryId).toBeNull();
    expect(validateEntry(form, '2026-12-05').ok).toBe(false);
  });
});

describe('proposalCards', () => {
  const names = { expense: [{ id: 'food', name: 'Food' }], income: [], accounts: [{ id: 'cash', name: 'Cash' }, { id: 'gcash', name: 'GCash' }] };
  const p = { kind: 'expense' as const, amount: 40, date: '2026-12-05', account: 'Cash', category: 'Food' };
  const cards = (...ps: (typeof p)[]) => proposalCards(ps, names, '2026-12-05');

  test('a valid proposal is saveable at its own Account', () => {
    const [c] = cards(p);
    expect(c.result).toMatchObject({ ok: true, entry: { amount: 4000, accountId: 'cash', categoryId: 'food' } });
  });
  test('an unknown or archived Account or Category shows an error, never another Account', () => {
    const [noAccount, noCategory] = cards({ ...p, account: 'Maya' }, { ...p, category: 'Archived one' });
    expect(noAccount.result).toEqual({ ok: false, error: 'Pick an Account.' });
    expect(noCategory.result).toEqual({ ok: false, error: 'Pick a Category.' });
  });
  test('a Transfer to an unknown To Account fails', () => {
    const [c] = proposalCards([{ kind: 'transfer', amount: 100, date: '2026-12-05', account: 'Cash', toAccount: 'Nowhere' }], names, '2026-12-05');
    expect(c.result.ok).toBe(false);
  });
  test.each([
    ['a string amount', { amount: '40' }],
    ['a zero amount', { amount: 0 }],
    ['an unknown kind', { kind: 'refund' }],
    ['a missing date', { date: undefined }],
    ['a slash date', { date: '05/12/2026' }],
    ['a non-string note', { note: 5 }],
    ['a string fee', { kind: 'transfer', toAccount: 'GCash', fee: '5' }],
  ])('%s becomes a plain error card instead of throwing', (_n, over) => {
    const [c] = proposalCards([{ ...p, ...over } as never], names, '2026-12-05');
    expect(c.result).toEqual({ ok: false, error: 'Orbi got this one wrong — edit it or skip it.' });
    expect(c.p).toBeNull();
  });
  test('two active Accounts with the same name are refused, not guessed', () => {
    const dup = { ...names, accounts: [{ id: 'a', name: 'Cash' }, { id: 'b', name: 'cash' }] };
    expect(proposalCards([p], dup, '2026-12-05')[0].result.ok).toBe(false);
  });
  test('carries the centavos for display', () => {
    expect(cards({ ...p, amount: 85.5 })[0].centavos).toBe(8550);
  });
  test('keeps order and a future date fails', () => {
    const out = cards(p, { ...p, date: '2026-12-06' });
    expect(out.map((c) => c.result.ok)).toEqual([true, false]);
  });
});

describe('singleFlight', () => {
  test('overlapping calls run the action once, a later call runs again', async () => {
    let writes = 0;
    const save = singleFlight(async () => { await Promise.resolve(); writes++; });
    await Promise.all([save(), save()]);
    expect(writes).toBe(1);
    await save();
    expect(writes).toBe(2);
  });
  test('an action that throws releases the guard', async () => {
    let n = 0;
    const save = singleFlight(async () => { if (n++ === 0) throw new Error('x'); });
    await expect(save()).rejects.toThrow();
    await expect(save()).resolves.toBeUndefined();
  });
});
