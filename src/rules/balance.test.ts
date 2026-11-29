import { type AccountTotals, currentBalance } from './balance';

const none: AccountTotals = { startingBalance: 0, income: 0, expenses: 0, transfersIn: 0, transfersOut: 0, fees: 0 };

describe('currentBalance', () => {
  test('is the Starting balance minus the Account’s Expenses', () => {
    expect(currentBalance({ ...none, startingBalance: 500000, expenses: 12550 })).toBe(487450);
    expect(currentBalance({ ...none, startingBalance: 500000 })).toBe(500000);
  });

  test('adds Income and Transfers in, and takes away Transfers out and their Fees', () => {
    expect(currentBalance({ startingBalance: 500000, income: 50000, expenses: 4000, transfersIn: 20000, transfersOut: 100000, fees: 1500 })).toBe(464500);
  });

  test('a ₱1,000 Bank → GCash Transfer with a ₱15 Fee: Bank −₱1,015, GCash +₱1,000', () => {
    expect(currentBalance({ ...none, startingBalance: 500000, transfersOut: 100000, fees: 1500 })).toBe(398500);
    expect(currentBalance({ ...none, transfersIn: 100000 })).toBe(100000);
  });

  test('can go negative, which hints at a missing Entry', () => {
    expect(currentBalance({ ...none, expenses: 4000 })).toBe(-4000);
    expect(currentBalance({ ...none, transfersOut: 100000, fees: 1500 })).toBe(-101500);
  });
});
