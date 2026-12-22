// Today's number: money in counted Accounts ÷ days until the next allowance (spec: docs/superpowers/specs/2026-11-30-daily-number-design.md).
import { addDays, today as dateOf, toLocalDate } from './dates';

export type PayEvery = 'weekly' | 'twice' | 'monthly';

/** The pairs of paydays offered for Twice a month. */
export const TWICE_PAYDAYS: readonly (readonly [number, number])[] = [[15, 30], [10, 25], [5, 20]];

/** The saved paydays ("15,30" or "25") as days of the month; null is Same as last time, also when they were picked for another frequency. */
export function parsePaydays(value: string | null, every: PayEvery): readonly number[] | null {
  if (every === 'twice') return TWICE_PAYDAYS.find((pair) => pair.join(',') === value) ?? null;
  const day = Number(value);
  return every === 'monthly' && Number.isInteger(day) && day >= 1 && day <= 31 ? [day] : null;
}

/** A day of the month as 1st, 22nd, 30th. */
export function ordinal(day: number): string {
  const teen = day >= 11 && day <= 13;
  return `${day}${(!teen && ['', 'st', 'nd', 'rd'][day % 10]) || 'th'}`;
}

const EARLY_DAYS = 5; // pay this many days before a payday is still that payday's

/** The first chosen payday more than 5 days after pay last came, so early or late pay doesn't move the next one. `days` in ascending order. */
function nextPayday(last: string, days: readonly number[]): string {
  const [y, m] = last.split('-').map(Number);
  const earliest = addDays(last, EARLY_DAYS);
  for (let month = m - 1; ; month++) {
    const lastDay = new Date(y, month + 1, 0).getDate();
    for (const day of days) {
      const date = dateOf(new Date(y, month, Math.min(day, lastDay), 12)); // in a short month, the 30th is the last day
      if (date > earliest) return date;
    }
  }
}

/**
 * The next allowance: the next chosen payday, or without any, a guess from how often it comes: 7 days, the same two days
 * each month (d <= 15 → d + 15, else d − 15 next month), or one calendar month. Days are clamped to the month's length.
 */
export function nextAllowance(last: string, every: PayEvery, paydays: readonly number[] | null = null): string {
  const [y, m, d] = last.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate(); // m is 1-based, so this is this month's last day
  if (every === 'weekly') return addDays(last, 7);
  if (paydays) return nextPayday(last, paydays);
  if (every === 'twice') {
    if (d <= 15) return dateOf(new Date(y, m - 1, Math.min(d + 15, lastDay), 12));
    const from = d === lastDay ? 30 : d; // the month's last day counts as the 30th
    return dateOf(new Date(y, m, from - 15, 12));
  }
  const nextLastDay = new Date(y, m + 1, 0).getDate();
  const from = d === lastDay ? Math.max(d, 30) : d; // February's last day counts as the 30th
  return dateOf(new Date(y, m, Math.min(from, nextLastDay), 12));
}

export type DailyEntry = { kind: 'expense' | 'income' | 'transfer'; amount: number; fee: number | null; accountId: string; toAccountId: string | null; categoryId: string | null };

export type DailyInput = {
  today: string; // YYYY-MM-DD
  pool: ReadonlySet<string>; // ids of active Accounts with in_daily = 1
  poolBalance: number; // sum of their Current balances now, centavos
  todays: readonly DailyEntry[]; // every Entry dated today
  cycleCategoryId: string | null; // null when the setting is missing or points at no Category
  lastCycleIncome: string | null; // date of the latest cycle-Category Income dated <= today, any Account
  allowanceSince: string | null; // fallback setting
  every: PayEvery;
  paydays: readonly number[] | null; // chosen days of the month; null = same as last time
};

export type Daily =
  | { state: 'ok'; today: number; spent: number; left: number; daysLeft: number; next: string }
  | { state: 'due'; money: number; next: string } // today is the guessed date
  | { state: 'late'; money: number; next: string }
  | { state: 'empty'; money: number; daysLeft: number; next: string }
  | { state: 'setup' }
  | { state: 'noPool' };

const DAY_MS = 24 * 60 * 60 * 1000;

/** How an Entry moves the pool: money out, money in, how much is spending, and how much arrived from outside the pool. */
function flows(e: DailyEntry, pool: ReadonlySet<string>): { out: number; into: number; spent: number; arrived: number } {
  const fromPool = pool.has(e.accountId);
  if (e.kind === 'expense') {
    const out = fromPool ? e.amount : 0;
    return { out, into: 0, spent: out, arrived: 0 };
  }
  if (e.kind === 'income') {
    const into = fromPool ? e.amount : 0;
    return { out: 0, into, spent: 0, arrived: into };
  }
  const toPool = e.toAccountId !== null && pool.has(e.toAccountId);
  const fee = e.fee ?? 0;
  const out = fromPool ? e.amount + fee : 0;
  const into = toPool ? e.amount : 0;
  // a move inside the pool only spends its fee, and brings nothing new in
  return { out, into, spent: fromPool && toPool ? fee : out, arrived: fromPool ? 0 : into };
}

export function dailyNumber(input: DailyInput): Daily {
  const { pool, todays } = input;
  if (pool.size === 0) return { state: 'noPool' };
  const last = input.lastCycleIncome ?? input.allowanceSince;
  if (input.cycleCategoryId === null || last === null) return { state: 'setup' };
  const next = nextAllowance(last, input.every, input.paydays);
  if (input.today === next) return { state: 'due', money: input.poolBalance, next };
  if (input.today > next) return { state: 'late', money: input.poolBalance, next };
  // round: a daylight-saving shift makes some days 23 or 25 hours
  const daysLeft = Math.round((toLocalDate(next).getTime() - toLocalDate(input.today).getTime()) / DAY_MS);

  let start = input.poolBalance;
  let spent = 0;
  for (const e of todays) {
    const f = flows(e, pool);
    start += f.out - f.into; // undo today, back to the end of yesterday
    if (last === input.today) start += f.arrived; // on allowance day, today's money in counts today
    spent += f.spent;
  }

  if (start <= 0) return { state: 'empty', money: input.poolBalance, daysLeft, next };
  const today = Math.floor(start / daysLeft / 100) * 100;
  return { state: 'ok', today, spent, left: today - spent, daysLeft, next };
}
