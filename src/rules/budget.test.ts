import { budgetInEffect, budgetRefusal, everythingElse, lineFill, limitRefusal, limitsInEffect, newlyOver, overLines, spentIn, spentOn, splitBar } from './budget';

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

describe('limitsInEffect', () => {
  const changes = [
    { categoryId: 'food', effectiveMonth: '2026-09', amount: 300000 },
    { categoryId: 'food', effectiveMonth: '2026-11', amount: 350000 },
    { categoryId: 'fun', effectiveMonth: '2026-10', amount: 100000 },
    { categoryId: 'fun', effectiveMonth: '2026-11', amount: null },
  ];

  test('gives each Category its latest change at or before the month', () => {
    expect(limitsInEffect(changes, '2026-10')).toEqual(new Map([['food', 300000], ['fun', 100000]]));
  });

  test('leaves out a Category whose limit was removed, or not set yet', () => {
    expect(limitsInEffect(changes, '2026-11')).toEqual(new Map([['food', 350000]]));
    expect(limitsInEffect(changes, '2026-08')).toEqual(new Map());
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

describe('spentOn', () => {
  const entries = [
    { kind: 'expense', amount: 150000, fee: null, categoryId: 'food' },
    { kind: 'expense', amount: 20000, fee: null, categoryId: 'food' },
    { kind: 'expense', amount: 1000, fee: null, categoryId: 'fees' },
    { kind: 'expense', amount: 50000, fee: null, categoryId: 'fun' },
    { kind: 'transfer', amount: 500000, fee: 1500, categoryId: null },
    { kind: 'income', amount: 3000000, fee: null, categoryId: 'salary' },
  ] as const;

  test("adds up one Category's Expenses", () => {
    expect(spentOn(entries, 'food', 'fees')).toBe(170000);
  });

  test('counts Transfer Fees under the Fees Category, but not the Transfer itself', () => {
    expect(spentOn(entries, 'fees', 'fees')).toBe(2500);
  });

  test('never counts Income', () => {
    expect(spentOn(entries, 'salary', 'fees')).toBe(0);
  });
});

describe('everythingElse', () => {
  const limits = [
    { categoryId: 'food', name: 'Food', limit: 300000, spent: 320000 },
    { categoryId: 'shopping', name: 'Shopping', limit: 200000, spent: 50000 },
  ];

  test('is the budget minus all limits, and what every Category without a limit spent', () => {
    expect(everythingElse({ budget: 1000000, spent: 600000, limits })).toEqual({ limit: 500000, spent: 230000 });
  });

  test('is ₱0 when the limits use the whole budget', () => {
    expect(everythingElse({ budget: 500000, spent: 370000, limits })).toEqual({ limit: 0, spent: 0 });
  });

  test('is not shown without any limits or without a budget', () => {
    expect(everythingElse({ budget: 1000000, spent: 600000, limits: [] })).toBeNull();
    expect(everythingElse({ budget: null, spent: 600000, limits })).toBeNull();
  });
});

describe('limitRefusal', () => {
  const limits = [
    { categoryId: 'food', limit: 300000 },
    { categoryId: 'shopping', limit: 200000 },
  ];

  test('refuses a limit past the room left, and says how much room there is', () => {
    expect(limitRefusal(1000000, limits, 'transport', 600000)).toBe('Only ₱5,000 room left in the Monthly budget.');
  });

  test('allows a limit that fits exactly', () => {
    expect(limitRefusal(1000000, limits, 'transport', 500000)).toBeNull();
  });

  test("doesn't count a Category's own old limit against its new one", () => {
    expect(limitRefusal(1000000, limits, 'food', 800000)).toBeNull();
    expect(limitRefusal(1000000, limits, 'food', 800100)).toBe('Only ₱8,000 room left in the Monthly budget.');
  });
});

describe('budgetRefusal', () => {
  const limits = [
    { categoryId: 'food', limit: 300000 },
    { categoryId: 'shopping', limit: 200000 },
  ];

  test("refuses a budget below the limits' total", () => {
    expect(budgetRefusal(400000, limits)).toBe('Your Category limits add up to ₱5,000. Lower them first.');
  });

  test("allows a budget equal to the limits' total, or any budget without limits", () => {
    expect(budgetRefusal(500000, limits)).toBeNull();
    expect(budgetRefusal(100, [])).toBeNull();
  });
});

describe('newlyOver', () => {
  const NOW = '2026-11';
  const under = { budget: 1000000, spent: 991500, limits: [] }; // ₱85 left

  test('says how far over when a save takes this month over', () => {
    expect(newlyOver('2026-11', under, { budget: 1000000, spent: 1011500, limits: [] }, NOW)).toBe('₱115 over this month');
  });

  test('names a past month', () => {
    expect(newlyOver('2026-10', under, { budget: 1000000, spent: 1020000, limits: [] }, NOW)).toBe('₱200 over in October');
  });

  test('names the year for a month in another year', () => {
    expect(newlyOver('2025-12', under, { budget: 1000000, spent: 1020000, limits: [] }, NOW)).toBe('₱200 over in December 2025');
  });

  test.each([
    ['the month was already over', { budget: 1000000, spent: 1011500, limits: [] }, { budget: 1000000, spent: 1012500, limits: [] }],
    ['the month lands exactly on its budget', under, { budget: 1000000, spent: 1000000, limits: [] }],
    ['the month has no budget', { budget: null, spent: 0, limits: [] }, { budget: null, spent: 5000000, limits: [] }],
    ['the month stays under', under, { budget: 1000000, spent: 995000, limits: [] }],
  ])('says nothing when %s', (_, before, after) => {
    expect(newlyOver('2026-11', before, after, NOW)).toBeNull();
  });

  describe('with Category limits', () => {
    const food = (spent: number) => ({ categoryId: 'food', name: 'Food', limit: 300000, spent });
    const month = (foodSpent: number, total: number) => ({ budget: 1000000, spent: total, limits: [food(foodSpent)] });

    test('names a Category that newly goes over this month', () => {
      expect(newlyOver('2026-11', month(290000, 290000), month(320000, 320000), NOW)).toBe('Food is now ₱200 over');
    });

    test('names a Category that newly went over in a past month', () => {
      expect(newlyOver('2026-10', month(290000, 290000), month(320000, 320000), NOW)).toBe('Food was ₱200 over in October');
    });

    test('names Everything else when the Categories without a limit go over their share', () => {
      // Everything else gets ₱7,000; ₱6,950 spent outside Food before, ₱7,100 after.
      expect(newlyOver('2026-11', month(0, 695000), month(0, 710000), NOW)).toBe('Everything else is now ₱100 over');
    });

    test('says both when one save takes the Monthly budget and a Category over', () => {
      expect(newlyOver('2026-11', month(290000, 990000), month(320000, 1020000), NOW)).toBe('₱200 over this month. Food is now ₱200 over');
    });

    test('says nothing about a Category that was already over', () => {
      expect(newlyOver('2026-11', month(310000, 310000), month(330000, 330000), NOW)).toBeNull();
    });
  });
});

describe('overLines', () => {
  const food = { categoryId: 'f', name: 'Food', limit: 500000, spent: 550000 };
  const fun = { categoryId: 'g', name: 'Fun', limit: 200000, spent: 200000 };

  test('lists each Category limit over, then Everything else, with how much over', () => {
    // budget 10,000; limits 7,000; Everything else 3,000 with 4,000 spent outside the limits
    expect(overLines({ budget: 1000000, spent: 1150000, limits: [food, fun] })).toEqual([
      { name: 'Food', over: 50000 },
      { name: 'Everything else', over: 400000 - 300000 },
    ]);
  });

  test('leaves out lines exactly at their limit, and is empty with no limits', () => {
    expect(overLines({ budget: 1000000, spent: 200000, limits: [fun] })).toEqual([]);
    expect(overLines({ budget: 100, spent: 5000, limits: [] })).toEqual([]);
  });
});

describe('lineFill', () => {
  test('is the share of the limit spent', () => {
    expect(lineFill({ limit: 400000, spent: 100000 })).toBe(0.25);
  });

  test('stops at full when over', () => {
    expect(lineFill({ limit: 400000, spent: 550000 })).toBe(1);
  });

  test('a ₱0 line is empty, or full once anything is spent', () => {
    expect(lineFill({ limit: 0, spent: 0 })).toBe(0);
    expect(lineFill({ limit: 0, spent: 100 })).toBe(1);
  });
});

describe('splitBar', () => {
  const limits = [
    { categoryId: 'food', name: 'Food', limit: 500000, spent: 550000 },
    { categoryId: 'bus', name: 'Transport', limit: 200000, spent: 124000 },
    { categoryId: 'groc', name: 'Groceries', limit: 400000, spent: 315000 },
  ];

  test('has one segment per limit plus Everything else, each as wide as its limit', () => {
    const bar = splitBar({ budget: 2000000, spent: 1158000, limits });
    expect(bar.map((s) => [s.name, s.share])).toEqual([
      ['Food', 500000],
      ['Transport', 200000],
      ['Groceries', 400000],
      ['Everything else', 900000],
    ]);
  });

  test('fills each segment by what it spent, and marks it over past its limit', () => {
    const bar = splitBar({ budget: 2000000, spent: 1158000, limits });
    expect(bar.map((s) => [s.fill, s.over])).toEqual([
      [1, true],
      [0.62, false],
      [0.7875, false],
      [169000 / 900000, false],
    ]);
  });

  test('without limits, is one segment for the whole budget', () => {
    expect(splitBar({ budget: 1000000, spent: 1200000, limits: [] })).toEqual([{ name: 'Monthly budget', share: 1000000, fill: 1, over: true }]);
  });

  test('is empty without a budget', () => {
    expect(splitBar({ budget: null, spent: 50000, limits: [] })).toEqual([]);
  });
});
