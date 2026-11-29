import { lockHint, removal } from './lifecycle';

const account = (changes = {}) => ({ name: 'Maya', entries: 0, balance: 0, ...changes });

describe('removal: an Account', () => {
  test('with no Entries can be deleted', () => {
    expect(removal(account())).toEqual({ action: 'delete', refusal: null });
  });

  test('with Entries and exactly ₱0 can be archived', () => {
    expect(removal(account({ entries: 2 }))).toEqual({ action: 'archive', refusal: null });
  });

  test.each([
    ['₱100 left', 10000, 'Maya still holds ₱100. Bring it to ₱0 first, e.g. with a Transfer.'],
    ['one centavo left', 1, 'Maya still holds ₱0.01. Bring it to ₱0 first, e.g. with a Transfer.'],
    ['a negative balance', -5000, 'Maya is at −₱50. Bring it to ₱0 first, e.g. with an Income.'],
  ])('with Entries and %s is refused', (_, balance, refusal) => {
    expect(removal(account({ entries: 2, balance }))).toEqual({ action: 'archive', refusal });
  });
});

describe('removal: a Category', () => {
  const category = (changes = {}) => ({ name: 'Ulam', entries: 0, builtIn: false, activeInList: 5, ...changes });

  test('with no Entries can be deleted', () => {
    expect(removal(category())).toEqual({ action: 'delete', refusal: null });
  });

  test('with Entries can be archived', () => {
    expect(removal(category({ entries: 3 }))).toEqual({ action: 'archive', refusal: null });
  });

  test.each([
    ['unused', 0, 'delete'],
    ['used', 3, 'archive'],
  ] as const)('Fees can never be removed, %s or not', (_, entries, action) => {
    expect(removal(category({ name: 'Fees', builtIn: true, entries }))).toEqual({
      action,
      refusal: 'Fees is built in: Transfer Fees count under it, so it always stays.',
    });
  });

  test.each([
    ['unused', 0, 'delete'],
    ['used', 3, 'archive'],
  ] as const)('the last active Category in its list is refused, %s or not', (_, entries, action) => {
    expect(removal(category({ entries, activeInList: 1 }))).toEqual({
      action,
      refusal: 'Ulam is the last active Category in this list. Add another one first.',
    });
  });
});

describe('lockHint: an Entry', () => {
  const maya = { name: 'Maya', archived: true };
  const cash = { name: 'Cash', archived: false };

  test('on active Accounts is not locked', () => {
    expect(lockHint([cash])).toBeNull();
  });

  test('on an Archived Account is locked, naming it', () => {
    expect(lockHint([maya])).toBe('Maya is archived. Unarchive it to change this.');
  });

  test('a Transfer is locked when either side is Archived', () => {
    expect(lockHint([cash, maya])).toBe('Maya is archived. Unarchive it to change this.');
    expect(lockHint([maya, cash])).toBe('Maya is archived. Unarchive it to change this.');
  });
});
