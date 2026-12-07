import { dailyNumber, nextAllowance, type DailyEntry, type DailyInput } from './daily';

describe('nextAllowance', () => {
  test.each([
    ['2026-11-05', '2026-12-05'],
    ['2026-01-31', '2026-02-28'],
    ['2028-01-31', '2028-02-29'],
    ['2026-12-15', '2027-01-15'],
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

const input = (overrides: Partial<DailyInput> = {}): DailyInput => ({
  today: '2026-11-29',
  pool: new Set(['gcash', 'cash']),
  poolBalance: 320000,
  todays: [],
  cycleCategoryId: 'allow',
  lastCycleIncome: '2026-11-05',
  allowanceSince: null,
  every: 'monthly',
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
