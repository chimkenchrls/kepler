// What the app tells Orbi's server about the user's money (spec: docs/superpowers/specs/2026-12-05-orbi-design.md).
import type { ProposedEntry, Summary } from '../orbi/protocol';
import type { CycleKind } from '../db/daily';
import type { EntryRow } from '../db/entries';
import { everythingElse, spentOn, type MonthSpending } from './budget';
import type { Daily } from './daily';
import { validateEntry, type EntryForm } from './entries';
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
  expenseCategories: { id: string; name: string; archived: number; builtIn: number }[];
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
  const fees = i.expenseCategories.find((c) => c.builtIn === 1)?.id ?? ''; // Transfer Fees count under the built-in Fees Category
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

// Round-trips the date so 2026-02-31 (which Date.parse rolls over) is refused.
const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

/** The date range of a look-up, checked: valid days, in order, at most a year apart. */
export function lookupRange(args: Record<string, unknown>): { from: string; to: string } | { error: string } {
  const { from, to } = args;
  if (!isDay(from) || !isDay(to)) return { error: 'from and to must be dates like 2026-12-05.' };
  if (from > to) return { error: 'from must not be after to.' };
  if ((Date.parse(to) - Date.parse(from)) / 86400000 > 366) return { error: 'The range can be at most 366 days.' };
  return { from, to };
}

const has = (value: string | null, wanted: unknown) => typeof wanted !== 'string' || (value ?? '').toLowerCase().includes(wanted.toLowerCase());
const is = (value: string | null, wanted: unknown) => typeof wanted !== 'string' || (value ?? '').toLowerCase() === wanted.toLowerCase();

export function findEntries(rows: EntryRow[], args: Record<string, unknown>) {
  const hits = rows
    .filter((e) => (typeof args.kind !== 'string' || e.kind === args.kind) && is(e.categoryName, args.category))
    .filter((e) => is(e.accountName, args.account) || is(e.toAccountName, args.account))
    .filter((e) => typeof args.text !== 'string' || has(e.note, args.text) || has(e.categoryName, args.text))
    .sort((a, b) => b.date.localeCompare(a.date));
  const sum = (kind: string) => toPesos(hits.filter((e) => e.kind === kind).reduce((n, e) => n + e.amount, 0));
  return {
    count: hits.length,
    totals: { expense: sum('expense'), income: sum('income'), transfer: sum('transfer') }, // transfer excludes fees
    entries: hits.slice(0, 30).map((e) => ({
      date: e.date, kind: e.kind, amount: toPesos(e.amount), category: e.categoryName, account: e.accountName, toAccount: e.toAccountName, note: e.note,
    })),
  };
}

/** Sums Expenses (default) or Incomes by Category, Account or day; a Transfer's Fee is an Expense under the Fees Category's current name. */
export function totals(rows: EntryRow[], args: Record<string, unknown>, feesName: string) {
  const kind = args.kind === 'income' ? 'income' : 'expense';
  const by = args.by === 'account' || args.by === 'day' ? args.by : 'category';
  const sums = new Map<string, number>();
  const add = (key: string | null, amount: number) => sums.set(key ?? '', (sums.get(key ?? '') ?? 0) + amount);
  const keyOf = (e: EntryRow, category: string | null) => (by === 'day' ? e.date : by === 'account' ? e.accountName : category);
  for (const e of rows) {
    if (e.kind === kind) add(keyOf(e, e.categoryName), e.amount);
    else if (kind === 'expense' && e.kind === 'transfer' && e.fee) add(keyOf(e, feesName), e.fee);
  }
  const groups = [...sums].map(([key, amount]) => ({ key, amount: toPesos(amount) })).sort((a, b) => b.amount - a.amount);
  return { total: toPesos([...sums.values()].reduce((a, b) => a + b, 0)), groups };
}

type Named = { id: string; name: string }[];

/** A proposal as the add form would hold it. `names` lists only active items; anything else gets no id and fails validation. */
export function proposalToForm(p: ProposedEntry, names: { expense: Named; income: Named; accounts: Named }): EntryForm {
  const find = (list: Named, name?: string) => {
    const hits = list.filter((x) => x.name.toLowerCase() === name?.toLowerCase());
    return hits.length === 1 ? hits[0].id : null; // two active with one name: refuse rather than guess
  };
  return {
    kind: p.kind,
    amountText: p.amount.toFixed(2),
    date: p.date,
    categoryId: p.kind === 'transfer' ? null : find(p.kind === 'income' ? names.income : names.expense, p.category),
    accountId: find(names.accounts, p.account),
    toAccountId: find(names.accounts, p.toAccount),
    feeText: p.fee === undefined ? '' : p.fee.toFixed(2),
    note: p.note ?? '',
  };
}

const WRONG = 'Orbi got this one wrong — edit it or skip it.';
const optString = (v: unknown) => v === undefined || typeof v === 'string';
const money = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** The model's output is untrusted: only a well-shaped proposal gets through. */
function shaped(p: unknown): p is ProposedEntry {
  const e = p as Record<string, unknown> | null;
  return !!e && typeof e === 'object' && ['expense', 'income', 'transfer'].includes(e.kind as string) && money(e.amount) && isDay(e.date)
    && typeof e.account === 'string' && optString(e.category) && optString(e.toAccount) && optString(e.note)
    && (e.fee === undefined || (typeof e.fee === 'number' && Number.isFinite(e.fee) && e.fee >= 0));
}

const blank: EntryForm = { kind: 'expense', amountText: '', date: '', categoryId: null, accountId: null, toAccountId: null, feeText: '', note: '' };

/** Each proposal as its form, whether it can be saved today, and its centavos; a name that isn't active has no id, so it errors instead of landing elsewhere. `p` is null for a malformed row. */
export function proposalCards(entries: ProposedEntry[], names: Parameters<typeof proposalToForm>[1], todayDate: string) {
  return entries.map((raw) => {
    if (!shaped(raw)) return { p: null, centavos: null, form: { ...blank, date: todayDate }, result: { ok: false as const, error: WRONG } };
    const form = proposalToForm(raw, names);
    return { p: raw, centavos: Math.round(raw.amount * 100), form, result: validateEntry(form, todayDate) };
  });
}

/** Wraps an async action so a call made while it is still running is ignored (a double tap must not save twice). */
export function singleFlight(fn: () => Promise<void>): () => Promise<void> {
  let running = false;
  return async () => {
    if (running) return;
    running = true;
    try {
      await fn();
    } finally {
      running = false;
    }
  };
}
