// Where it went: one month's spending by Category (spec: docs/superpowers/specs/2026-12-06-where-it-went-design.md).
import type { EntryRow } from '../db/entries';
import { spentIn } from './budget';

/** The built-in Fees Category, where Transfer Fees count. */
export type FeesCategory = { id: string; name: string; icon: string | null };

/** One Category's spending in a month, in centavos, and its share of the month (0 to 1). */
export type SpendingLine = { categoryId: string; name: string; icon: string | null; amount: number; share: number };

// The Budget tab's rule: Transfers count under Fees, and only Expenses and Transfer Fees count as spent.
const categoryOf = (e: EntryRow, feesId: string) => (e.kind === 'transfer' ? feesId : e.categoryId);

/** A month's total spent and every Category spent on, biggest first (ties by name). Counted like the Budget tab. */
export function whereItWent(entries: readonly EntryRow[], fees: FeesCategory): { total: number; lines: SpendingLine[] } {
  const lines = new Map<string, SpendingLine>();
  for (const e of entries) {
    const amount = spentIn([e]);
    const id = categoryOf(e, fees.id);
    if (amount === 0 || id === null) continue;
    const line = lines.get(id);
    if (line) line.amount += amount;
    else if (id === fees.id) lines.set(id, { categoryId: id, name: fees.name, icon: fees.icon, amount, share: 0 });
    else lines.set(id, { categoryId: id, name: e.categoryName!, icon: e.categoryIcon, amount, share: 0 });
  }
  const total = spentIn(entries);
  const sorted = [...lines.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  return { total, lines: sorted.map((l) => ({ ...l, share: l.amount / total })) };
}

/** The Entries behind one Category's line, in the given order. For Fees: Transfers with a fee and Expenses filed under Fees. */
export function entriesIn(entries: readonly EntryRow[], categoryId: string, feesId: string): EntryRow[] {
  return entries.filter((e) => categoryOf(e, feesId) === categoryId && spentIn([e]) > 0);
}

/** A share as a whole percent. A sliver above zero says "<1%" rather than "0%". */
export function percent(share: number): string {
  return share === 0 ? '0%' : share < 0.005 ? '<1%' : `${Math.round(share * 100)}%`;
}

/** The biggest lines as "Food 38% · Transport 18% · Shopping 15%". */
export function topShares(lines: readonly SpendingLine[], n = 3): string {
  return lines.slice(0, n).map((l) => `${l.name} ${percent(l.share)}`).join(' · ');
}
