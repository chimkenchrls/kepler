import { dailyNumber, nextAllowance, ordinal, parsePaydays, type DailyEntry, type DailyInput } from './daily';

describe('nextAllowance', () => {
  test.each([
    ['2026-11-05', '2026-12-05'],
    ['2026-01-31', '2026-02-28'],
    ['2028-01-31', '2028-02-29'],
    ['2026-12-15', '2027-01-15'],
    ['2027-02-28', '2027-03-30'], // February's last day counts as the 30th
    ['2028-02-29', '2028-03-30'],
    ['2028-02-28', '2028-03-28'], // not the last day in a leap year
    ['2026-04-30', '2026-05-30'],
    ['2026-12-31', '2027-01-31'],
  ])('%s → %s (one calendar month, day clamped)', (last, next) => {
    expect(nextAllowance(last, 'monthly')).toBe(next);
  });

  test.each([
    ['2026-12-15', '2026-12-30'],
    ['2026-12-30', '2027-01-15'],
    ['2026-12-31', '2027-01-15'],
    ['2026-11-30', '2026-12-15'],
    ['2027-02-15', '2027-02-28'],
    ['2027-02-28', '2027-03-15'],
    ['2028-02-15', '2028-02-29'],
    ['2026-12-10', '2026-12-25'],
    ['2026-12-25', '2027-01-10'],
    ['2026-12-05', '2026-12-20'],
    ['2026-12-20', '2027-01-05'],
    ['2026-12-01', '2026-12-16'],
    ['2026-12-16', '2027-01-01'],
  ])('twice a month: %s → %s', (last, next) => {
    expect(nextAllowance(last, 'twice')).toBe(next);
  });

  test('weekly: 7 days later', () => {
    expect(nextAllowance('2026-12-28', 'weekly')).toBe('2027-01-04');
  });
});

describe('nextAllowance with chosen paydays: the first one more than 5 days after pay last came', () => {
  test.each([
    // 15 & 30: early, on time, late
    ['2026-12-13', [15, 30], '2026-12-30'],
    ['2026-12-10', [15, 30], '2026-12-30'], // exactly 5 days early is still that payday
    ['2026-12-09', [15, 30], '2026-12-15'], // 6 days before is not
    ['2026-12-15', [15, 30], '2026-12-30'],
    ['2026-12-18', [15, 30], '2026-12-30'],
    // New Year
    ['2026-12-29', [15, 30], '2027-01-15'],
    ['2026-12-30', [15, 30], '2027-01-15'],
    ['2027-01-02', [15, 30], '2027-01-15'],
    // February: the 30th is the last day
    ['2027-02-15', [15, 30], '2027-02-28'],
    ['2028-02-15', [15, 30], '2028-02-29'],
    ['2027-02-26', [15, 30], '2027-03-15'],
    ['2027-02-28', [15, 30], '2027-03-15'],
    ['2027-03-01', [15, 30], '2027-03-15'],
    // the other pairs
    ['2026-12-10', [10, 25], '2026-12-25'],
    ['2026-12-23', [10, 25], '2027-01-10'],
    ['2026-12-04', [5, 20], '2026-12-20'],
    ['2026-12-31', [5, 20], '2027-01-20'], // the 5th's pay, 5 days early
  ])('twice a month: %s on %j → %s', (last, paydays, next) => {
    expect(nextAllowance(last, 'twice', paydays)).toBe(next);
  });

  test.each([
    ['2026-12-23', [25], '2027-01-25'], // early
    ['2026-12-25', [25], '2027-01-25'], // on time
    ['2026-12-28', [25], '2027-01-25'], // late
    ['2026-12-10', [25], '2026-12-25'], // the day was changed: the next one is this month's
    ['2026-12-29', [1], '2027-02-01'], // early, over New Year
    ['2027-01-30', [30], '2027-02-28'],
    ['2027-02-26', [30], '2027-03-30'],
    ['2027-02-28', [30], '2027-03-30'],
    ['2027-01-31', [31], '2027-02-28'],
    ['2027-02-28', [31], '2027-03-31'],
    ['2027-03-31', [31], '2027-04-30'],
  ])('monthly: %s on %j → %s', (last, paydays, next) => {
    expect(nextAllowance(last, 'monthly', paydays)).toBe(next);
  });

  test('weekly pay ignores them', () => {
    expect(nextAllowance('2026-12-13', 'weekly', [15, 30])).toBe('2026-12-20');
  });
});

describe('parsePaydays', () => {
  test.each([
    ['15,30', 'twice', [15, 30]],
    ['10,25', 'twice', [10, 25]],
    ['5,20', 'twice', [5, 20]],
    ['1', 'monthly', [1]],
    ['31', 'monthly', [31]],
  ] as const)('%s, %s', (value, every, days) => {
    expect(parsePaydays(value, every)).toEqual(days);
  });

  test.each([
    [null, 'twice'], ['', 'twice'], ['', 'monthly'], // Same as last time
    ['25', 'twice'], ['15,30', 'monthly'], // picked for the other frequency
    ['15,30', 'weekly'], ['7,22', 'twice'], ['0', 'monthly'], ['32', 'monthly'], ['2.5', 'monthly'], ['abc', 'monthly'],
  ] as const)('%j, %s is Same as last time', (value, every) => {
    expect(parsePaydays(value, every)).toBeNull();
  });
});

test('ordinal', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30, 31].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '30th', '31st']);
});

const input = (overrides: Partial<DailyInput> = {}): DailyInput => ({
  today: '2026-11-29',
  pool: new Set(['gcash', 'cash']),
  poolBalance: 320000,
  todays: [],
  cycleCategoryId: 'allow',
  lastCycleIncome: '2026-11-05',
  allowanceSince: null,
  every: 'monthly',
  paydays: null,
  ...overrides,
});

const entry = (e: Partial<DailyEntry> & Pick<DailyEntry, 'kind' | 'amount' | 'accountId'>): DailyEntry => ({
  fee: null,
  toAccountId: null,
  categoryId: null,
  ...e,
});

describe('dailyNumber', () => {
  test('divides the money by the days left, rounded down to whole pesos', () => {
    // 320000 / 6 = 53333.3 → ₱533
    expect(dailyNumber(input())).toEqual({ state: 'ok', daysLeft: 6, next: '2026-12-05', today: 53300, spent: 0, left: 53300 });
  });

  test('twice a month on payday: 15 days left', () => {
    expect(dailyNumber(input({ today: '2026-12-15', lastCycleIncome: '2026-12-15', poolBalance: 750000, every: 'twice' }))).toMatchObject({ state: 'ok', daysLeft: 15, today: 50000 });
  });

  test('chosen paydays: paid on the 13th for the 15th, the money lasts until the 30th', () => {
    expect(dailyNumber(input({ today: '2026-12-13', lastCycleIncome: '2026-12-13', poolBalance: 850000, every: 'twice', paydays: [15, 30] }))).toMatchObject({ state: 'ok', next: '2026-12-30', daysLeft: 17, today: 50000 });
  });

  describe("today's Entries", () => {
    test("spending counts down against today's number, which stays fixed for the day", () => {
      const todays = [entry({ kind: 'expense', amount: 10000, accountId: 'gcash' })];
      expect(dailyNumber(input({ todays, poolBalance: 310000 }))).toMatchObject({ today: 53300, spent: 10000, left: 43300 });
    });

    test('going over leaves a negative amount left', () => {
      const todays = [entry({ kind: 'expense', amount: 60000, accountId: 'gcash' })];
      expect(dailyNumber(input({ todays, poolBalance: 260000 }))).toMatchObject({ left: -6700 });
    });

    test("Income that isn't the allowance waits until tomorrow", () => {
      const todays = [entry({ kind: 'income', amount: 50000, accountId: 'gcash', categoryId: 'gift' })];
      expect(dailyNumber(input({ todays, poolBalance: 370000 }))).toMatchObject({ today: 53300, spent: 0 });
    });

    test('a Transfer out of the pool counts as spent', () => {
      const todays = [entry({ kind: 'transfer', amount: 20000, accountId: 'gcash', toAccountId: 'savings' })];
      expect(dailyNumber(input({ todays, poolBalance: 300000 }))).toMatchObject({ today: 53300, spent: 20000 });
    });

    test('a Transfer inside the pool spends only its fee', () => {
      const todays = [entry({ kind: 'transfer', amount: 20000, fee: 1500, accountId: 'gcash', toAccountId: 'cash' })];
      expect(dailyNumber(input({ todays, poolBalance: 318500 }))).toMatchObject({ today: 53300, spent: 1500 });
    });

    test('an Expense from an Archived or uncounted Account spends nothing', () => {
      const todays = [entry({ kind: 'expense', amount: 5000, accountId: 'old' })];
      expect(dailyNumber(input({ todays }))).toMatchObject({ today: 53300, spent: 0 });
    });
  });

  describe('allowance day', () => {
    // 820000 / 30 = 27333.3 → ₱273
    const allowanceDay = { state: 'ok', daysLeft: 30, next: '2026-12-29', today: 27300, spent: 0, left: 27300 };

    test('an allowance to an uncounted Account, moved into the pool the same day, counts today', () => {
      const todays = [
        entry({ kind: 'income', amount: 500000, accountId: 'bank', categoryId: 'allow' }),
        entry({ kind: 'transfer', amount: 500000, accountId: 'bank', toAccountId: 'gcash' }),
      ];
      expect(dailyNumber(input({ lastCycleIncome: '2026-11-29', todays, poolBalance: 820000 }))).toEqual(allowanceDay);
    });

    test('an allowance straight into a counted Account counts today', () => {
      const todays = [entry({ kind: 'income', amount: 500000, accountId: 'gcash', categoryId: 'allow' })];
      expect(dailyNumber(input({ lastCycleIncome: '2026-11-29', todays, poolBalance: 820000 }))).toEqual(allowanceDay);
    });

    test('a move inside the pool on allowance day is not counted twice', () => {
      const todays = [
        entry({ kind: 'income', amount: 500000, accountId: 'gcash', categoryId: 'allow' }),
        entry({ kind: 'transfer', amount: 20000, accountId: 'gcash', toAccountId: 'cash' }),
      ];
      expect(dailyNumber(input({ lastCycleIncome: '2026-11-29', todays, poolBalance: 820000 }))).toEqual(allowanceDay);
    });

    test('a second allowance restarts the cycle from its own date', () => {
      expect(dailyNumber(input({ lastCycleIncome: '2026-11-20' }))).toMatchObject({ next: '2026-12-20' });
    });
  });

  test('due: on the guessed date itself, it stops dividing but is not late yet', () => {
    expect(dailyNumber(input({ today: '2026-12-05' }))).toEqual({ state: 'due', money: 320000, next: '2026-12-05' });
  });

  describe('late: after the guessed date, it stops dividing', () => {
    test.each(['2026-12-06', '2026-12-09'])('today %s', (today) => {
      expect(dailyNumber(input({ today }))).toEqual({ state: 'late', money: 320000, next: '2026-12-05' });
    });
  });

  test.each([-5000, 0])('empty: nothing to spread when the money at the start of today is %d', (poolBalance) => {
    expect(dailyNumber(input({ poolBalance }))).toEqual({ state: 'empty', money: poolBalance, daysLeft: 6, next: '2026-12-05' });
  });

  describe('setup', () => {
    test('no allowance logged and no fallback date', () => {
      expect(dailyNumber(input({ lastCycleIncome: null, allowanceSince: null }))).toEqual({ state: 'setup' });
    });

    test('no cycle Category', () => {
      expect(dailyNumber(input({ cycleCategoryId: null }))).toEqual({ state: 'setup' });
    });

    test('the fallback date is used while no allowance is logged', () => {
      expect(dailyNumber(input({ lastCycleIncome: null, allowanceSince: '2026-11-10' }))).toMatchObject({ next: '2026-12-10' });
    });
  });

  test('no counted Accounts comes before setup', () => {
    expect(dailyNumber(input({ pool: new Set(), lastCycleIncome: null }))).toEqual({ state: 'noPool' });
  });
});
