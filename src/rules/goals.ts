// Savings goals (spec: docs/superpowers/specs/2026-12-06-savings-goals-design.md).
import { parseAmount } from './money';
import { tidyName } from './names';
import { percent } from './spending';

/** What each of a goal's Accounts added since it joined: its balance minus the starting point it was given. A missing Account counts as ₱0. */
export function goalBalances(goal: { accountIds: readonly string[]; baselines: Readonly<Record<string, number>> }, balances: ReadonlyMap<string, number>): number[] {
  return goal.accountIds.map((id) => (balances.get(id) ?? 0) - (goal.baselines[id] ?? 0));
}

/** What a goal's tile shows. Amounts in centavos; fraction is 0 to 1 for the bar. byMonth (YYYY-MM) is set with perMonth. */
export type GoalStatus = {
  noAccounts: boolean;
  saved: number;
  fraction: number;
  percent: string;
  reached: boolean;
  passed: boolean;
  perMonth: number | null;
  byMonth: string | null;
};

/** Calendar months from today's month to the target's month (Dec → Jun = 6), at least 1. */
export function monthsLeft(todayDate: string, targetDate: string): number {
  const months = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  return Math.max(1, months(targetDate) - months(todayDate));
}

/** A goal's progress from its Accounts' balances: saved, the bar, and how much a month reaches it by the target date. */
export function goalStatus(goal: { target: number; targetDate: string | null }, balances: readonly number[], todayDate: string): GoalStatus {
  const saved = balances.reduce((sum, b) => sum + b, 0);
  const fraction = Math.min(1, Math.max(0, saved / goal.target));
  const reached = saved >= goal.target;
  const passed = !reached && goal.targetDate !== null && goal.targetDate < todayDate;
  const onTrack = !reached && !passed && goal.targetDate !== null;
  return {
    noAccounts: balances.length === 0,
    saved,
    fraction,
    percent: percent(reached ? fraction : Math.min(fraction, 0.99)), // never "100%" before it's reached
    reached,
    passed,
    // Rounded up to the peso so following it reaches the target on time.
    perMonth: onTrack ? Math.ceil((goal.target - saved) / monthsLeft(todayDate, goal.targetDate!) / 100) * 100 : null,
    byMonth: onTrack ? goal.targetDate!.slice(0, 7) : null,
  };
}

/** Checks the goal form: a name, a target above ₱0 and at least one Account. */
export function goalRefusal(form: { name: string; targetText: string; accountIds: readonly string[] }):
  { ok: true; name: string; target: number } | { ok: false; error: string } {
  const name = tidyName(form.name);
  if (name === '') return { ok: false, error: 'Give the goal a name.' };
  const target = parseAmount(form.targetText);
  if (!target.ok) return target;
  if (form.accountIds.length === 0) return { ok: false, error: 'Pick an Account.' };
  return { ok: true, name, target: target.centavos };
}
