import type { EntryRow } from '../db/entries';
import { entriesToCsv } from './export';

const HEADER = 'Date,Type,Amount,Category,Account,To account,Note';

function row(overrides: Partial<EntryRow>): EntryRow {
  return {
    id: 'e1', kind: 'expense', amount: 8500, date: '2026-12-06', note: null, fee: null,
    accountId: 'a1', accountName: 'Cash', toAccountId: null, toAccountName: null,
    categoryId: 'c1', categoryName: 'Food', categoryIcon: null,
    ...overrides,
  };
}

test('header only when there are no Entries', () => {
  expect(entriesToCsv([], 'Fees')).toBe(HEADER);
});

test('one row per Expense and Income, in the order given', () => {
  expect(entriesToCsv([
    row({ note: 'ulam' }),
    row({ kind: 'income', amount: 1500000, date: '2026-12-05', categoryName: 'Salary', accountName: 'BPI' }),
  ], 'Fees')).toBe([HEADER, '2026-12-06,Expense,85.00,Food,Cash,,ulam', '2026-12-05,Income,15000.00,Salary,BPI,,'].join('\r\n'));
});

test('a Transfer with a fee is followed by an Expense row under Fees', () => {
  const transfer = row({ kind: 'transfer', amount: 200000, fee: 1500, categoryName: null, accountName: 'BPI', toAccountName: 'GCash' });
  expect(entriesToCsv([transfer], 'Fees')).toBe([HEADER,
    '2026-12-06,Transfer,2000.00,,BPI,GCash,',
    '2026-12-06,Expense,15.00,Fees,BPI,,Fee on transfer to GCash'].join('\r\n'));
});

test('a Transfer without a fee is one row', () => {
  const transfer = row({ kind: 'transfer', amount: 200000, fee: null, categoryName: null, accountName: 'BPI', toAccountName: 'GCash' });
  expect(entriesToCsv([transfer], 'Fees').split('\r\n')).toHaveLength(2);
});

test('writes pesos with two decimals', () => {
  const amounts = (a: number) => entriesToCsv([row({ amount: a })], 'Fees').split('\r\n')[1].split(',')[2];
  expect(amounts(115)).toBe('1.15');
  expect(amounts(4050)).toBe('40.50');
  expect(amounts(1)).toBe('0.01');
  expect(amounts(100000000000)).toBe('1000000000.00');
});

test('quotes fields with a comma, a double quote or a line break', () => {
  const csv = entriesToCsv([row({ note: 'ulam, kanin', categoryName: 'Food "out"', accountName: 'Wallet\nold' })], 'Fees');
  expect(csv.split('\r\n')[1]).toBe('2026-12-06,Expense,85.00,"Food ""out""","Wallet\nold",,"ulam, kanin"');
});
