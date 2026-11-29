import { type EntryForm, validateEntry } from './entries';

const TODAY = '2026-11-28';
const form = (changes: Partial<EntryForm> = {}): EntryForm => ({
  kind: 'expense',
  amountText: '40',
  date: TODAY,
  categoryId: 'transport',
  accountId: 'cash',
  toAccountId: null,
  feeText: '',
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

describe('validateEntry: an Income', () => {
  test('is ready to save like an Expense', () => {
    expect(validateEntry(form({ kind: 'income', amountText: '500', categoryId: 'gift' }), TODAY)).toEqual({
      ok: true,
      entry: { kind: 'income', amount: 50000, date: TODAY, categoryId: 'gift', accountId: 'cash', note: null },
    });
  });

  test('needs a Category and an Account', () => {
    expect(validateEntry(form({ kind: 'income', categoryId: null }), TODAY)).toEqual({ ok: false, error: 'Pick a Category.' });
    expect(validateEntry(form({ kind: 'income', accountId: null }), TODAY)).toEqual({ ok: false, error: 'Pick an Account.' });
  });
});

describe('validateEntry: a Transfer', () => {
  const transfer = (changes: Partial<EntryForm> = {}) =>
    form({ kind: 'transfer', amountText: '1,000', categoryId: null, accountId: 'bpi', toAccountId: 'gcash', ...changes });

  test('is ready to save with no Category and no Fee', () => {
    expect(validateEntry(transfer(), TODAY)).toEqual({
      ok: true,
      entry: { kind: 'transfer', amount: 100000, date: TODAY, accountId: 'bpi', toAccountId: 'gcash', fee: null, note: null },
    });
  });

  test('saves a Fee in centavos', () => {
    expect(validateEntry(transfer({ feeText: '15' }), TODAY)).toMatchObject({ ok: true, entry: { fee: 1500 } });
  });

  test('ignores a Category left over from another kind', () => {
    expect(validateEntry(transfer({ categoryId: 'food' }), TODAY)).toMatchObject({ ok: true, entry: { kind: 'transfer' } });
    expect(validateEntry(transfer({ categoryId: 'food' }), TODAY)).not.toHaveProperty('entry.categoryId');
  });

  test.each([
    ['no From Account', { accountId: null }, 'Pick a From Account.'],
    ['no To Account', { toAccountId: null }, 'Pick a To Account.'],
    ['the same From and To', { toAccountId: 'bpi' }, 'From and To must be different Accounts.'],
    ['a ₱0 Fee', { feeText: '0' }, 'Fee: Enter an amount more than ₱0.'],
    ['a Fee that isn’t a number', { feeText: 'abc' }, 'Fee: Enter an amount like 40 or 40.50.'],
    ['a Fee over ₱10M', { feeText: '10000001' }, 'Fee: The most you can enter is ₱10,000,000.'],
  ])('is refused with %s', (_, changes, error) => {
    expect(validateEntry(transfer(changes), TODAY)).toEqual({ ok: false, error });
  });

  test('treats a blank Fee as no Fee', () => {
    expect(validateEntry(transfer({ feeText: '  ' }), TODAY)).toMatchObject({ ok: true, entry: { fee: null } });
  });
});

describe('validateEntry: an Expense', () => {
  test('ignores a To Account and Fee left over from a Transfer', () => {
    const result = validateEntry(form({ toAccountId: 'gcash', feeText: 'abc' }), TODAY);
    expect(result).toMatchObject({ ok: true, entry: { kind: 'expense' } });
    expect(result).not.toHaveProperty('entry.fee');
  });
});
