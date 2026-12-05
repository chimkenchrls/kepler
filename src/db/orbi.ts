import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { LookupCall, LookupResult, Summary } from '../orbi/protocol';
import { currentBalance } from '../rules/balance';
import { addDays, monthOf } from '../rules/dates';
import { buildSummary, findEntries, lookupRange, totals } from '../rules/orbi';
import { monthSpending } from './budget';
import { listAccounts } from './accounts';
import { listCategories } from './categories';
import { loadDaily } from './daily';
import { listEntries } from './entries';
import { getSetting, setSetting } from './settings';

/** The anonymous id the server rate-limits by; made once, kept in the database. */
export async function getInstallId(db: SQLiteDatabase): Promise<string> {
  const saved = await getSetting(db, 'install_id');
  if (saved) return saved;
  const id = randomUUID();
  await setSetting(db, 'install_id', id);
  return id;
}

export async function loadSummary(db: SQLiteDatabase, today: string): Promise<Summary> {
  const [{ daily, kind }, spending, accounts, expenseCategories, incomeCategories, recent, name] = await Promise.all([
    loadDaily(db, today),
    monthSpending(db, monthOf(today)),
    listAccounts(db),
    listCategories(db, 'expense'),
    listCategories(db, 'income'),
    listEntries(db, { start: addDays(today, -34), end: today }),
    getSetting(db, 'name'),
  ]);
  return buildSummary({
    today, name, kind, daily, spending, expenseCategories, incomeCategories, recent,
    accounts: accounts.map((a) => ({ name: a.name, kind: a.kind, balance: currentBalance(a), archived: a.archived })),
  });
}

export async function runLookup(db: SQLiteDatabase, call: LookupCall): Promise<LookupResult> {
  const done = (result: unknown): LookupResult => ({ callId: call.callId, name: call.name, result });
  const range = lookupRange(call.args);
  if ('error' in range) return done({ error: range.error });
  const rows = await listEntries(db, { start: range.from, end: range.to });
  if (call.name === 'find_entries') return done(findEntries(rows, call.args));
  if (call.name === 'totals') {
    const fees = (await listCategories(db, 'expense')).find((c) => c.builtIn === 1)?.name ?? 'Fees';
    return done(totals(rows, call.args, fees));
  }
  return done({ error: `Unknown look-up ${call.name}.` });
}
