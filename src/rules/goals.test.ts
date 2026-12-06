import { goalBalances, goalRefusal, goalStatus, monthsLeft } from './goals';

describe('goalStatus', () => {
  const goal = { target: 3000000, targetDate: '2027-06-15' };
  const today = '2026-12-06';

  test('adds up its Accounts and works out the share', () => {
    expect(goalStatus(goal, [1000000, 200000], today)).toMatchObject({ noAccounts: false, saved: 1200000, fraction: 0.4, percent: '40%', reached: false });
  });

  test('says how much a month reaches the target on time, rounded up to the peso', () => {
    expect(goalStatus(goal, [1200000], today)).toMatchObject({ perMonth: 300000, byMonth: '2027-06' });
    expect(goalStatus(goal, [1999999], today).perMonth).toBe(166700);
  });

  test('is reached at or above the target, with no per-month line', () => {
    expect(goalStatus(goal, [3120000], today)).toMatchObject({ saved: 3120000, fraction: 1, percent: '100%', reached: true, perMonth: null, byMonth: null });
    expect(goalStatus(goal, [3000000], today).reached).toBe(true);
  });

  test('never says 100% before it is reached', () => {
    expect(goalStatus(goal, [2985000], today)).toMatchObject({ percent: '99%', reached: false });
  });

  test('counts an overdrawn total as nothing for the bar', () => {
    expect(goalStatus(goal, [-50000], today)).toMatchObject({ saved: -50000, fraction: 0, percent: '0%' });
  });

  test('asks for the whole remainder when the target is this month', () => {
    expect(goalStatus({ ...goal, targetDate: '2026-12-31' }, [1000000], today)).toMatchObject({ perMonth: 2000000, byMonth: '2026-12' });
  });

  test('says the target date passed, with no per-month line', () => {
    expect(goalStatus({ ...goal, targetDate: '2026-12-01' }, [1000000], today)).toMatchObject({ passed: true, perMonth: null, byMonth: null });
    expect(goalStatus({ ...goal, targetDate: today }, [1000000], today)).toMatchObject({ passed: false, perMonth: 2000000 });
  });

  test('has no per-month line without a target date', () => {
    expect(goalStatus({ ...goal, targetDate: null }, [1000000], today)).toMatchObject({ perMonth: null, byMonth: null, passed: false });
  });

  test('knows when it has no Accounts', () => {
    expect(goalStatus(goal, [], today)).toMatchObject({ noAccounts: true, saved: 0 });
  });
});

describe('monthsLeft', () => {
  test('counts calendar months, at least one', () => {
    expect(monthsLeft('2026-12-06', '2027-06-15')).toBe(6);
    expect(monthsLeft('2026-12-06', '2026-12-31')).toBe(1);
  });
});

describe('goalRefusal', () => {
  const form = { name: 'Laptop', targetText: '30,000', accountIds: ['a'] };

  test('needs a name, a target above zero and an Account', () => {
    expect(goalRefusal({ ...form, name: '  ' })).toEqual({ ok: false, error: 'Give the goal a name.' });
    expect(goalRefusal({ ...form, targetText: '0' }).ok).toBe(false);
    expect(goalRefusal({ ...form, accountIds: [] })).toEqual({ ok: false, error: 'Pick at least one Account.' });
  });

  test('trims the name and returns the target in centavos', () => {
    expect(goalRefusal({ ...form, name: ' Laptop ' })).toEqual({ ok: true, name: 'Laptop', target: 3000000 });
  });
});

describe('goalBalances', () => {
  test('counts only what was added since each Account joined the goal', () => {
    const balances = new Map([['gsave', 3500000], ['bank', 200000]]);
    // GSave joined at ₱30,000 (start from ₱0); the bank joined counting what it had
    expect(goalBalances({ accountIds: ['gsave', 'bank'], baselines: { gsave: 3000000 } }, balances)).toEqual([500000, 200000]);
  });
  test('a goal made on an Account that already holds the target starts at ₱0, not reached', () => {
    const balances = new Map([['gsave', 3000000]]);
    const saved = goalBalances({ accountIds: ['gsave'], baselines: { gsave: 3000000 } }, balances);
    expect(goalStatus({ target: 3000000, targetDate: null }, saved, '2026-12-06')).toMatchObject({ saved: 0, reached: false, percent: '0%' });
  });
  test('money moved out below the start shows as nothing for the bar', () => {
    const saved = goalBalances({ accountIds: ['gsave'], baselines: { gsave: 3000000 } }, new Map([['gsave', 2500000]]));
    expect(goalStatus({ target: 3000000, targetDate: null }, saved, '2026-12-06')).toMatchObject({ saved: -500000, fraction: 0 });
  });
  test('an Account missing from the list counts as ₱0', () => {
    expect(goalBalances({ accountIds: ['gone'], baselines: {} }, new Map())).toEqual([0]);
  });
});
