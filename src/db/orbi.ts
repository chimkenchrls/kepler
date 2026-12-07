import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { makePost, type Post } from '../orbi/client';
import type { SavedMessages } from '../orbi/messages';
import type { LookupCall, LookupResult, Messages, Summary } from '../orbi/protocol';
import { currentBalance } from '../rules/balance';
import { addDays, monthOf, today } from '../rules/dates';
import { buildSummary, findEntries, lookupRange, totals } from '../rules/orbi';
import { monthSpending } from './budget';
import { listAccounts } from './accounts';
import { listCategories } from './categories';
import { loadDaily } from './daily';
import { listEntries } from './entries';
import { getSetting, setSetting } from './settings';

/** The anonymous id the server rate-limits by; made once, kept in the database. */
async function getInstallId(db: SQLiteDatabase): Promise<string> {
  const saved = await getSetting(db, 'install_id');
  if (saved) return saved;
  const id = randomUUID();
  await setSetting(db, 'install_id', id);
  return id;
}

/** The only way the app reaches Orbi: sends nothing unless Orbi is on, and keeps the messages left. */
export function orbiPost(db: SQLiteDatabase, onMessages?: (m: Messages) => void): Post {
  return async (path, body) => {
    if ((await getSetting(db, 'orbi')) !== 'on') return { ok: false, text: 'Orbi is off.' };
    const save = (m: Messages) => {
      const saved: SavedMessages = { ...m, month: monthOf(today()) };
      setSetting(db, 'orbi_messages', JSON.stringify(saved)).catch(() => {}); // a failed save only hides the count
      onMessages?.(m);
    };
    return makePost(await getInstallId(db), save)(path, body);
  };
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
