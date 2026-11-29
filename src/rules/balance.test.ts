import { currentBalance } from './balance';

describe('currentBalance', () => {
  test('is the Starting balance minus the Account’s Expenses', () => {
    expect(currentBalance({ startingBalance: 500000, expenses: 12550 })).toBe(487450);
    expect(currentBalance({ startingBalance: 500000, expenses: 0 })).toBe(500000);
  });

  test('can go negative, which hints at a missing Entry', () => {
    expect(currentBalance({ startingBalance: 0, expenses: 4000 })).toBe(-4000);
  });
});
