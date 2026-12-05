// What the app tells Orbi's server about the user's money (spec: docs/superpowers/specs/2026-12-05-orbi-design.md).
import type { Summary } from '../orbi/protocol';
import type { CycleKind } from '../db/daily';
import type { EntryRow } from '../db/entries';
import { everythingElse, spentOn, type MonthSpending } from './budget';
import type { Daily } from './daily';
import { addDays, monthOf } from './dates';

/** Centavos as pesos, exact to the centavo. */
export const toPesos = (centavos: number): number => Math.round(centavos) / 100;

export type SummaryInput = {
  today: string;
  name: string | null;
  kind: CycleKind;
  daily: Daily;
  spending: MonthSpending;
  accounts: { name: string; kind: string; balance: number; archived: number }[];
  expenseCategories: { id: string; name: string; archived: number }[];
  incomeCategories: { name: string; archived: number }[];
  recent: EntryRow[]; // Entries dated in the 35 days up to today
};

function todayLine(d: Daily): Summary['today'] {
  switch (d.state) {
    case 'ok':
      return { state: 'ok', left: toPesos(d.left), budget: toPesos(d.today), spent: toPesos(d.spent), daysLeft: d.daysLeft, next: d.next };
    case 'due':
    case 'late':
    case 'empty':
      return { state: d.state, money: toPesos(d.money), next: d.next };
    default:
      return { state: d.state };
  }
}

export function buildSummary(i: SummaryInput): Summary {
  const rest = everythingElse(i.spending);
  const fees = i.expenseCategories.find((c) => c.name === 'Fees')?.id ?? ''; // Transfer Fees count under the built-in Fees Category
  const within = (from: string, to: string) => i.recent.filter((e) => e.date >= from && e.date <= to);
  const month = i.recent.filter((e) => monthOf(e.date) === monthOf(i.today));
  const last7 = within(addDays(i.today, -6), i.today);
  const usual = within(addDays(i.today, -34), addDays(i.today, -7));
  return {
    date: i.today,
    name: i.name,
    cycle: i.kind,
    today: todayLine(i.daily),
    month: {
      budget: i.spending.budget === null ? null : toPesos(i.spending.budget),
      spent: toPesos(i.spending.spent),
      limits: i.spending.limits.map((l) => ({ category: l.name, limit: toPesos(l.limit), spent: toPesos(l.spent) })),
      everythingElse: rest && { limit: toPesos(rest.limit), spent: toPesos(rest.spent) },
    },
    expenseCategories: i.expenseCategories
      .filter((c) => !c.archived)
      .map((c) => ({
        name: c.name,
        thisMonth: toPesos(spentOn(month, c.id, fees)),
        last7: toPesos(spentOn(last7, c.id, fees)),
        usualWeek: toPesos(spentOn(usual, c.id, fees) / 4),
      })),
    incomeCategories: i.incomeCategories.filter((c) => !c.archived).map((c) => c.name),
    accounts: i.accounts.filter((a) => !a.archived).map((a) => ({ name: a.name, kind: a.kind, balance: toPesos(a.balance) })),
  };
}
