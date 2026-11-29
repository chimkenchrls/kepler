import { monthName } from './dates';
import { formatAmount } from './money';

/** One "from this month on" change to the Monthly budget. A null amount means the budget was removed. */
export type BudgetChange = { effectiveMonth: string; amount: number | null }; // YYYY-MM, centavos

/** The Monthly budget for a month: the latest change at or before it, or null when none is set. */
export function budgetInEffect(changes: BudgetChange[], month: string): number | null {
  let latest: BudgetChange | undefined;
  for (const c of changes) {
    if (c.effectiveMonth <= month && (!latest || c.effectiveMonth > latest.effectiveMonth)) latest = c;
  }
  return latest?.amount ?? null;
}

/** One "from this month on" change to a Category limit. A null amount means the limit was removed. */
export type LimitChange = BudgetChange & { categoryId: string };

/** Each Category's limit for a month, keyed by Category id. Removed or not-yet-set limits are left out. */
export function limitsInEffect(changes: LimitChange[], month: string): Map<string, number> {
  const limits = new Map<string, number>();
  for (const id of new Set(changes.map((c) => c.categoryId))) {
    const amount = budgetInEffect(changes.filter((c) => c.categoryId === id), month);
    if (amount !== null) limits.set(id, amount);
  }
  return limits;
}

type SpendingEntry ={ kind: 'expense' | 'income' | 'transfer'; amount: number; fee: number | null };

/** What a month's Entries spent: every Expense plus every Transfer Fee. Transfers move money and Income never raises the budget. */
export function spentIn(entries: readonly SpendingEntry[]): number {
  return entries.reduce((sum, e) => sum + (e.kind === 'expense' ? e.amount : e.kind === 'transfer' ? (e.fee ?? 0) : 0), 0);
}

type CategorizedEntry = SpendingEntry & { categoryId: string | null };

/** What one Expense Category spent. Transfer Fees count under the Fees Category. */
export function spentOn(entries: readonly CategorizedEntry[], categoryId: string, feesId: string): number {
  return spentIn(entries.filter((e) => (e.kind === 'transfer' ? feesId : e.categoryId) === categoryId));
}

/** One Category limit in effect for a month and what that Category spent, in centavos. */
export type LimitLine = { categoryId: string; name: string; limit: number; spent: number };

/** A month's Monthly budget (null when none), what it spent, and its Category limits, in centavos. */
export type MonthSpending = { budget: number | null; spent: number; limits: LimitLine[] };

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** The share of the budget left after all limits, and what the Categories without one spent. Null without limits. */
export function everythingElse({ budget, spent, limits }: MonthSpending): { limit: number; spent: number } | null {
  if (budget === null || limits.length === 0) return null;
  return { limit: budget - sum(limits.map((l) => l.limit)), spent: spent - sum(limits.map((l) => l.spent)) };
}

/** How full a line's track is, 0 to 1. A ₱0 line (Everything else) is empty, or full once anything is spent. */
export function lineFill({ limit, spent }: { limit: number; spent: number }): number {
  return limit > 0 ? Math.min(Math.max(spent / limit, 0), 1) : spent > 0 ? 1 : 0;
}

/** The Budget hero's split bar: one segment per Category limit plus Everything else (or the whole budget without limits). */
export function splitBar(s: MonthSpending): { name: string; share: number; fill: number; over: boolean }[] {
  if (s.budget === null) return [];
  const rest = everythingElse(s);
  const lines = rest ? [...s.limits, { name: 'Everything else', ...rest }] : [{ name: 'Monthly budget', limit: s.budget, spent: s.spent }];
  return lines.map((l) => ({ name: l.name, share: l.limit, fill: lineFill(l), over: l.spent > l.limit }));
}

type Limit = Pick<LimitLine, 'categoryId' | 'limit'>;

/** Why a Category limit can't be set, or null. All limits together must fit in the Monthly budget. */
export function limitRefusal(budget: number, limits: readonly Limit[], categoryId: string, amount: number): string | null {
  const room = budget - sum(limits.filter((l) => l.categoryId !== categoryId).map((l) => l.limit));
  return amount > room ? `Only ${formatAmount(room)} room left in the Monthly budget.` : null;
}

/** Why the Monthly budget can't be changed to `amount`, or null. It can't drop below the Category limits. */
export function budgetRefusal(amount: number, limits: readonly Limit[]): string | null {
  const total = sum(limits.map((l) => l.limit));
  return amount < total ? `Your Category limits add up to ${formatAmount(total)}. Lower them first.` : null;
}

type Line = { limit: number; spent: number };
const isOver = (line: Line | null | undefined) => !!line && line.spent > line.limit;

/** Each Category limit over this month, then Everything else if it is over, with how much over in centavos. */
export function overLines(s: MonthSpending): { name: string; over: number }[] {
  const rest = everythingElse(s);
  const lines = [...s.limits, ...(rest ? [{ name: 'Everything else', ...rest }] : [])];
  return lines.filter(isOver).map((l) => ({ name: l.name, over: l.spent - l.limit }));
}

/**
 * The warning when a save newly takes a month over its budget, a Category limit or Everything else, or null.
 * Lines that were already over stay quiet.
 */
export function newlyOver(month: string, before: MonthSpending, after: MonthSpending, currentMonth: string): string | null {
  const year = month.slice(0, 4);
  const past = month === currentMonth ? null : `${monthName(month)}${year === currentMonth.slice(0, 4) ? '' : ` ${year}`}`;
  const budgetLine = (s: MonthSpending) => (s.budget === null ? null : { limit: s.budget, spent: s.spent });
  type Check = [name: string | null, before: Line | null | undefined, after: Line | null];
  const lines: Check[] = [
    [null, budgetLine(before), budgetLine(after)],
    ...after.limits.map((l): Check => [l.name, before.limits.find((b) => b.categoryId === l.categoryId), l]),
    ['Everything else', everythingElse(before), everythingElse(after)],
  ];
  const messages = lines
    .filter(([, b, a]) => !isOver(b) && isOver(a))
    .map(([name, , a]) => {
      const over = formatAmount(a!.spent - a!.limit);
      if (name === null) return past ? `${over} over in ${past}` : `${over} over this month`;
      return past ? `${name} was ${over} over in ${past}` : `${name} is now ${over} over`;
    });
  return messages.length > 0 ? messages.join('. ') : null;
}
