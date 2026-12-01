import { countGap } from './count';

describe('countGap', () => {
  test('counted less is an expense for the gap', () => {
    expect(countGap(124000, 105000)).toEqual({ kind: 'expense', amount: 19000 });
  });

  test('an empty wallet logs the whole balance', () => {
    expect(countGap(41500, 0)).toEqual({ kind: 'expense', amount: 41500 });
  });

  test('counted more is an income for the gap', () => {
    expect(countGap(100000, 106000)).toEqual({ kind: 'income', amount: 6000 });
  });

  test('counting ₱0 on an overdrawn account is an income', () => {
    expect(countGap(-5000, 0)).toEqual({ kind: 'income', amount: 5000 });
  });

  test('a match has nothing to log', () => {
    expect(countGap(50000, 50000)).toEqual({ kind: 'none' });
  });
});
