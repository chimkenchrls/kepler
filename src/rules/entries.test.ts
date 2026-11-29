import { type EntryForm, validateEntry } from './entries';

const TODAY = '2026-11-28';
const form = (changes: Partial<EntryForm> = {}): EntryForm => ({
  kind: 'expense',
  amountText: '40',
  date: TODAY,
  categoryId: 'transport',
  accountId: 'cash',
  note: '',
  ...changes,
});

describe('validateEntry: an Expense', () => {
  test('is ready to save with its amount in centavos and a trimmed note', () => {
    expect(validateEntry(form({ amountText: '85.50', note: '  ulam  ' }), TODAY)).toEqual({
      ok: true,
      entry: { kind: 'expense', amount: 8550, date: TODAY, categoryId: 'transport', accountId: 'cash', note: 'ulam' },
    });
  });

  test('saves an empty note as no note', () => {
    expect(validateEntry(form({ note: '   ' }), TODAY)).toMatchObject({ ok: true, entry: { note: null } });
  });
});

describe('validateEntry refuses an Expense with', () => {
  test.each([
    ['no amount', { amountText: '' }, 'Enter an amount.'],
    ['a ₱0 amount', { amountText: '0' }, 'Enter an amount more than ₱0.'],
    ['an amount over ₱10M', { amountText: '10000000.01' }, 'The most you can enter is ₱10,000,000.'],
    ['a future date', { date: '2026-11-29' }, 'The date can’t be in the future.'],
    ['no Category', { categoryId: null }, 'Pick a Category.'],
    ['no Account', { accountId: null }, 'Pick an Account.'],
  ])('%s', (_, changes, error) => {
    expect(validateEntry(form(changes), TODAY)).toEqual({ ok: false, error });
  });
});
