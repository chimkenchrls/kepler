import { budgetInEffect, newlyOver, spentIn } from './budget';

describe('budgetInEffect', () => {
  const changes = [
    { effectiveMonth: '2026-09', amount: 1000000 },
    { effectiveMonth: '2026-11', amount: 2000000 },
  ];

  test('is none before the first change', () => {
    expect(budgetInEffect(changes, '2026-08')).toBeNull();
  });

  test('is the latest change at or before the month', () => {
    expect(budgetInEffect(changes, '2026-09')).toBe(1000000);
    expect(budgetInEffect(changes, '2026-10')).toBe(1000000);
    expect(budgetInEffect(changes, '2026-11')).toBe(2000000);
    expect(budgetInEffect(changes, '2027-03')).toBe(2000000);
  });

  test('is none from the month it was removed, while earlier months keep theirs', () => {
    const removed = [...changes, { effectiveMonth: '2026-12', amount: null }];
    expect(budgetInEffect(removed, '2026-12')).toBeNull();
    expect(budgetInEffect(removed, '2026-11')).toBe(2000000);
  });

  test('does not depend on the order the changes arrive in', () => {
    expect(budgetInEffect([...changes].reverse(), '2026-10')).toBe(1000000);
  });
});

describe('spentIn', () => {
  test('counts every Expense and every Transfer Fee, never Income or the Transfer itself', () => {
    const entries = [
      { kind: 'expense', amount: 990000, fee: null },
      { kind: 'transfer', amount: 500000, fee: 1500 },
      { kind: 'transfer', amount: 20000, fee: null },
      { kind: 'income', amount: 3000000, fee: null },
    ] as const;
    expect(spentIn(entries)).toBe(991500);
  });

  test('is ₱0 for a month with no Entries', () => {
    expect(spentIn([])).toBe(0);
  });
});

describe('newlyOver', () => {
  const NOW = '2026-11';
  const under = { budget: 1000000, spent: 991500 }; // ₱85 left

  test('says how far over when a save takes this month over', () => {
    expect(newlyOver('2026-11', under, { budget: 1000000, spent: 1011500 }, NOW)).toBe('₱115 over this month');
  });

  test('names a past month', () => {
    expect(newlyOver('2026-10', under, { budget: 1000000, spent: 1020000 }, NOW)).toBe('₱200 over in October');
  });

  test('names the year for a month in another year', () => {
    expect(newlyOver('2025-12', under, { budget: 1000000, spent: 1020000 }, NOW)).toBe('₱200 over in December 2025');
  });

  test.each([
    ['the month was already over', { budget: 1000000, spent: 1011500 }, { budget: 1000000, spent: 1012500 }],
    ['the month lands exactly on its budget', under, { budget: 1000000, spent: 1000000 }],
    ['the month has no budget', { budget: null, spent: 0 }, { budget: null, spent: 5000000 }],
    ['the month stays under', under, { budget: 1000000, spent: 995000 }],
  ])('says nothing when %s', (_, before, after) => {
    expect(newlyOver('2026-11', before, after, NOW)).toBeNull();
  });
});
