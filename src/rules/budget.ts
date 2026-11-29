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

type SpendingEntry = { kind: 'expense' | 'income' | 'transfer'; amount: number; fee: number | null };

/** What a month's Entries spent: every Expense plus every Transfer Fee. Transfers move money and Income never raises the budget. */
export function spentIn(entries: readonly SpendingEntry[]): number {
  return entries.reduce((sum, e) => sum + (e.kind === 'expense' ? e.amount : e.kind === 'transfer' ? (e.fee ?? 0) : 0), 0);
}

/** A month's Monthly budget (null when none) and what it spent, in centavos. */
export type MonthSpending = { budget: number | null; spent: number };

const isOver = ({ budget, spent }: MonthSpending) => budget !== null && spent > budget;

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The one-line warning when a save newly takes a month over its budget, or null. Already over stays quiet. */
export function newlyOver(month: string, before: MonthSpending, after: MonthSpending, currentMonth: string): string | null {
  if (isOver(before) || !isOver(after)) return null;
  const over = formatAmount(after.spent - after.budget!);
  if (month === currentMonth) return `${over} over this month`;
  const [year, m] = month.split('-');
  return `${over} over in ${MONTH_NAMES[Number(m) - 1]}${year === currentMonth.slice(0, 4) ? '' : ` ${year}`}`;
}
