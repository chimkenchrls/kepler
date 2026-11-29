import { defaultIcon, ICON_KEYS, iconKey } from './icons';

test('the fixed list has the 31 keys, salary included, transfer not', () => {
  expect(ICON_KEYS).toHaveLength(31);
  expect(new Set(ICON_KEYS).size).toBe(31);
  expect(ICON_KEYS).toContain('salary');
  expect(ICON_KEYS).not.toContain('transfer' as never);
});

describe('iconKey', () => {
  test('a known key comes back as itself', () => {
    expect(iconKey('bus')).toBe('bus');
  });

  test('missing or unknown keys mean the dot (null)', () => {
    expect(iconKey(null)).toBeNull();
    expect(iconKey('')).toBeNull();
    expect(iconKey('rocket')).toBeNull();
    expect(iconKey('transfer')).toBeNull(); // the Transfer arrows are not a Category icon
  });
});

describe('defaultIcon', () => {
  test('seeded Expense names get their icons', () => {
    expect(defaultIcon('expense', 'Food')).toBe('food');
    expect(defaultIcon('expense', 'Transport')).toBe('bus');
    expect(defaultIcon('expense', 'Load & Internet')).toBe('wifi');
    expect(defaultIcon('expense', 'Fees')).toBe('fees');
  });

  test('seeded Income names get their icons', () => {
    expect(defaultIcon('income', 'Salary')).toBe('salary');
    expect(defaultIcon('income', 'Refund')).toBe('wallet');
  });

  test('Other exists in both lists', () => {
    expect(defaultIcon('expense', 'Other')).toBe('other');
    expect(defaultIcon('income', 'Other')).toBe('other');
  });

  test('a renamed default, a wrong type or a made-up name gets none', () => {
    expect(defaultIcon('expense', 'Pagkain')).toBeNull();
    expect(defaultIcon('expense', 'food')).toBeNull(); // only the exact seeded name
    expect(defaultIcon('income', 'Food')).toBeNull();
    expect(defaultIcon('expense', 'Salary')).toBeNull();
  });

  test('every default is on the fixed list', () => {
    const names = ['Food', 'Transport', 'Load & Internet', 'Bills', 'Groceries', 'Padala', 'Shopping', 'Health', 'Fun', 'Other', 'Fees'];
    for (const n of names) expect(ICON_KEYS).toContain(defaultIcon('expense', n));
    for (const n of ['Salary', 'Gift', 'Refund', 'Other']) expect(ICON_KEYS).toContain(defaultIcon('income', n));
  });
});
