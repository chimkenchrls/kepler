import type { SQLiteDatabase } from 'expo-sqlite';

import { deleteGoal, listGoals, saveGoal } from './goals';
import { MIGRATIONS, migrate, SCHEMA_VERSION } from './migrations';

// eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories can't use imports
jest.mock('expo-crypto', () => ({ randomUUID: () => require('node:crypto').randomUUID() }));

type Param = string | number | null;
type Statement = { run: (...p: Param[]) => unknown; get: (...p: Param[]) => unknown; all: (...p: Param[]) => unknown[] };
// Node's built-in SQLite (Node 22.5+, CI runs 24): no extra dependency. require, because the app has no Node types.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => { exec: (sql: string) => void; prepare: (sql: string) => Statement } };

/** Node's built-in SQLite behind the few expo-sqlite methods the migrations use. */
function openTestDb() {
  const d = new DatabaseSync(':memory:');
  const db = {
    execAsync: async (sql: string) => void d.exec(sql),
    runAsync: async (sql: string, ...params: Param[]) => d.prepare(sql).run(...params),
    getFirstAsync: async (sql: string, ...params: Param[]) => d.prepare(sql).get(...params) ?? null,
    getAllAsync: async (sql: string, ...params: Param[]) => d.prepare(sql).all(...params),
    withTransactionAsync: async (work: () => Promise<void>) => {
      d.exec('BEGIN');
      try {
        await work();
        d.exec('COMMIT');
      } catch (e) {
        d.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return db as unknown as SQLiteDatabase;
}

/** A database as Phase 1 left it: schema version 1. */
async function versionOneDb() {
  const db = openTestDb();
  await db.withTransactionAsync(async () => {
    await MIGRATIONS[0](db);
    await db.execAsync('PRAGMA user_version = 1');
  });
  return db;
}

/** A database as the icons step left it: schema version 2. */
async function versionTwoDb() {
  const db = openTestDb();
  await db.withTransactionAsync(async () => {
    await MIGRATIONS[0](db);
    await MIGRATIONS[1](db);
    await db.execAsync('PRAGMA user_version = 2');
  });
  return db;
}

/** A database as the daily number step left it: schema version 3. */
async function versionThreeDb() {
  const db = openTestDb();
  await db.withTransactionAsync(async () => {
    await MIGRATIONS[0](db);
    await MIGRATIONS[1](db);
    await MIGRATIONS[2](db);
    await db.execAsync('PRAGMA user_version = 3');
  });
  return db;
}

const icons = (db: SQLiteDatabase) =>
  db.getAllAsync<{ name: string; type: string; icon: string | null }>('SELECT name, type, icon FROM categories ORDER BY type, position');
const version = async (db: SQLiteDatabase) => (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))!.user_version;

describe('migration 2: Category icons', () => {
  test('defaults get their icons; a renamed default and user-made Categories get the dot', async () => {
    const db = await versionOneDb();
    await db.runAsync("UPDATE categories SET name = 'Pamasahe' WHERE name = 'Transport'");
    await db.runAsync("INSERT INTO categories (id, name, type, position, updated_at) VALUES ('u1', 'Ulam', 'expense', 11, 'now')");
    await db.runAsync("INSERT INTO categories (id, name, type, position, updated_at) VALUES ('u2', 'Bonus', 'income', 4, 'now')");

    await migrate(db);

    const rows = await icons(db);
    const icon = (type: string, name: string) => rows.find((r) => r.type === type && r.name === name)?.icon;
    expect(icon('expense', 'Food')).toBe('food');
    expect(icon('expense', 'Fees')).toBe('fees');
    expect(icon('expense', 'Pamasahe')).toBeNull();
    expect(icon('expense', 'Ulam')).toBeNull();
    expect(icon('income', 'Salary')).toBe('salary');
    expect(icon('income', 'Other')).toBe('other');
    expect(icon('income', 'Bonus')).toBeNull();
    expect(await version(db)).toBe(SCHEMA_VERSION);
  });

  test('Entries and Accounts survive it unchanged', async () => {
    const db = await versionOneDb();
    const cash = (await db.getFirstAsync<{ id: string }>('SELECT id FROM accounts'))!.id;
    const food = (await db.getFirstAsync<{ id: string }>("SELECT id FROM categories WHERE name = 'Food'"))!.id;
    await db.runAsync(
      "INSERT INTO entries (id, kind, amount, date, created_at, account_id, category_id, updated_at) VALUES ('e1', 'expense', 4000, '2026-11-29', 'now', ?, ?, 'now')",
      cash, food,
    );

    await migrate(db);

    expect(await db.getAllAsync('SELECT id, amount, category_id AS c FROM entries')).toEqual([{ id: 'e1', amount: 4000, c: food }]);
    expect(await db.getAllAsync('SELECT name FROM accounts')).toEqual([{ name: 'Cash' }]);
  });

  test('an empty database migrates all the way, with every default icon set', async () => {
    const db = openTestDb();

    await migrate(db);

    const rows = await icons(db);
    expect(rows).toHaveLength(18); // 12 Expense + 6 Income, Allowance and Untracked included
    expect(rows.every((r) => r.icon !== null)).toBe(true);
    expect(await version(db)).toBe(SCHEMA_VERSION);
  });

  test('running it again on an up-to-date database changes nothing', async () => {
    const db = openTestDb();
    await migrate(db);
    await db.runAsync("UPDATE categories SET icon = 'car' WHERE name = 'Transport'");

    await migrate(db);

    expect((await icons(db)).find((r) => r.name === 'Transport')?.icon).toBe('car');
  });
});

describe('migration 3: daily number', () => {
  const allowances = (db: SQLiteDatabase) =>
    db.getAllAsync<{ id: string; icon: string | null; position: number }>(
      "SELECT id, icon, position FROM categories WHERE type = 'income' AND name = 'Allowance'",
    );
  const setting = async (db: SQLiteDatabase, key: string) =>
    (await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key))?.value;

  test('every existing Account counts toward today', async () => {
    const db = await versionTwoDb();
    await db.runAsync("INSERT INTO accounts (id, name, kind, starting_balance, position, updated_at) VALUES ('g', 'GCash', 'gcash', 0, 1, 'now')");

    await migrate(db);

    expect(await db.getAllAsync('SELECT in_daily FROM accounts')).toEqual([{ in_daily: 1 }, { in_daily: 1 }]);
  });

  test('adds Allowance at the end of the Income list and makes it the cycle Category', async () => {
    const db = await versionTwoDb();
    await db.runAsync("INSERT INTO categories (id, name, type, position, updated_at) VALUES ('b', 'Bonus', 'income', 7, 'now')");

    await migrate(db);

    const rows = await allowances(db);
    expect(rows).toEqual([{ id: expect.any(String), icon: 'family', position: 8 }]);
    expect(await setting(db, 'cycle_category')).toBe(rows[0].id);
    expect(await setting(db, 'cycle_kind')).toBe('allowance');
  });

  test('uses an Income Category already named Allowance instead of adding another', async () => {
    const db = await versionTwoDb();
    await db.runAsync("INSERT INTO categories (id, name, type, position, updated_at) VALUES ('mine', 'Allowance', 'income', 4, 'now')");

    await migrate(db);

    expect(await allowances(db)).toEqual([{ id: 'mine', icon: null, position: 4 }]);
    expect(await setting(db, 'cycle_category')).toBe('mine');
  });

  test('an empty database migrates all the way, with Allowance and both settings', async () => {
    const db = openTestDb();

    await migrate(db);

    const rows = await allowances(db);
    expect(rows).toHaveLength(1);
    expect(await setting(db, 'cycle_category')).toBe(rows[0].id);
    expect(await setting(db, 'cycle_kind')).toBe('allowance');
    expect(await version(db)).toBe(SCHEMA_VERSION);
  });
});

describe('migration 4: wallet count', () => {
  const untracked = (db: SQLiteDatabase, type: string) =>
    db.getAllAsync<{ id: string; icon: string | null; position: number }>(
      "SELECT id, icon, position FROM categories WHERE type = ? AND name = 'Untracked'",
      type,
    );
  const setting = async (db: SQLiteDatabase, key: string) =>
    (await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key))?.value;

  test('adds Untracked at the end of the Expense and Income lists, with both settings', async () => {
    const db = await versionThreeDb();
    await db.runAsync("INSERT INTO categories (id, name, type, position, updated_at) VALUES ('x', 'Ulam', 'expense', 12, 'now')");
    await db.runAsync("INSERT INTO categories (id, name, type, position, updated_at) VALUES ('b', 'Bonus', 'income', 7, 'now')");

    await migrate(db);

    const expense = await untracked(db, 'expense');
    const income = await untracked(db, 'income');
    expect(expense).toEqual([{ id: expect.any(String), icon: 'wallet', position: 13 }]);
    expect(income).toEqual([{ id: expect.any(String), icon: 'wallet', position: 8 }]);
    expect(await setting(db, 'untracked_expense')).toBe(expense[0].id);
    expect(await setting(db, 'untracked_income')).toBe(income[0].id);
  });

  test('uses Categories already named Untracked instead of adding others', async () => {
    const db = await versionThreeDb();
    await db.runAsync("INSERT INTO categories (id, name, type, position, updated_at) VALUES ('mine-e', 'Untracked', 'expense', 3, 'now')");
    await db.runAsync("INSERT INTO categories (id, name, type, position, updated_at) VALUES ('mine-i', 'Untracked', 'income', 2, 'now')");

    await migrate(db);

    expect(await untracked(db, 'expense')).toEqual([{ id: 'mine-e', icon: null, position: 3 }]);
    expect(await untracked(db, 'income')).toEqual([{ id: 'mine-i', icon: null, position: 2 }]);
    expect(await setting(db, 'untracked_expense')).toBe('mine-e');
    expect(await setting(db, 'untracked_income')).toBe('mine-i');
  });

  test('an empty database migrates all the way, with both Untracked Categories and settings', async () => {
    const db = openTestDb();

    await migrate(db);

    const expense = await untracked(db, 'expense');
    const income = await untracked(db, 'income');
    expect(expense).toHaveLength(1);
    expect(income).toHaveLength(1);
    expect(await setting(db, 'untracked_expense')).toBe(expense[0].id);
    expect(await setting(db, 'untracked_income')).toBe(income[0].id);
    expect(await version(db)).toBe(SCHEMA_VERSION);
  });
});

describe('migration 5: savings goals', () => {
  /** A migrated database with one goal and the seeded Cash Account. */
  async function goalDb() {
    const db = openTestDb();
    await migrate(db); // turns foreign_keys on, like the app
    const cash = (await db.getFirstAsync<{ id: string }>('SELECT id FROM accounts'))!.id;
    await db.runAsync("INSERT INTO goals (id, name, target, target_date, position, created_at, updated_at) VALUES ('g1', 'Laptop', 3000000, NULL, 0, 'now', 'now')");
    await db.runAsync("INSERT INTO goal_accounts (goal_id, account_id) VALUES ('g1', ?)", cash);
    return { db, cash };
  }
  const links = (db: SQLiteDatabase) => db.getAllAsync('SELECT goal_id AS g, account_id AS a FROM goal_accounts');

  test('step 5 adds goals and their Accounts', async () => {
    const { db, cash } = await goalDb();

    expect(await db.getAllAsync('SELECT name, target, target_date AS d FROM goals')).toEqual([{ name: 'Laptop', target: 3000000, d: null }]);
    expect(await links(db)).toEqual([{ g: 'g1', a: cash }]);
    expect(await version(db)).toBe(SCHEMA_VERSION);
  });

  test('an Account can belong to only one goal', async () => {
    const { db, cash } = await goalDb();
    await db.runAsync("INSERT INTO goals (id, name, target, position, created_at, updated_at) VALUES ('g2', 'Trip', 500000, 1, 'now', 'now')");

    await expect(db.runAsync("INSERT INTO goal_accounts (goal_id, account_id) VALUES ('g2', ?)", cash)).rejects.toThrow();
  });

  test('deleting a goal or an Account removes its links', async () => {
    const { db, cash } = await goalDb();
    await db.runAsync('DELETE FROM goals');
    expect(await links(db)).toEqual([]);
    expect(await db.getAllAsync('SELECT id FROM accounts')).toEqual([{ id: cash }]);

    await db.runAsync("INSERT INTO goals (id, name, target, position, created_at, updated_at) VALUES ('g2', 'Trip', 500000, 0, 'now', 'now')");
    await db.runAsync("INSERT INTO goal_accounts (goal_id, account_id) VALUES ('g2', ?)", cash);
    await db.runAsync('DELETE FROM accounts');
    expect(await links(db)).toEqual([]);
    expect(await db.getAllAsync('SELECT id FROM goals')).toEqual([{ id: 'g2' }]);
  });

  test('a target must be above zero', async () => {
    const { db } = await goalDb();

    await expect(
      db.runAsync("INSERT INTO goals (id, name, target, position, created_at, updated_at) VALUES ('g0', 'Zero', 0, 1, 'now', 'now')"),
    ).rejects.toThrow();
  });

  test('saveGoal adds at the end, updates in place and replaces the links; deleteGoal keeps the Account', async () => {
    const { db, cash } = await goalDb();
    await db.runAsync("INSERT INTO accounts (id, name, kind, starting_balance, position, updated_at) VALUES ('gs', 'GSave', 'gcash', 0, 1, 'now')");

    await saveGoal(db, { name: 'Trip', target: 500000, targetDate: '2027-06-15', accountIds: ['gs'], baselines: { gs: 120000 } });
    const trip = (await listGoals(db))[1];
    expect(trip).toEqual({ id: expect.any(String), name: 'Trip', target: 500000, targetDate: '2027-06-15', accountIds: ['gs'], baselines: { gs: 120000 } });

    await saveGoal(db, { ...trip, name: 'Japan', targetDate: null, accountIds: [], baselines: {} });
    await saveGoal(db, { id: 'g1', name: 'Laptop', target: 3000000, targetDate: null, accountIds: [cash, 'gs'], baselines: {} });
    expect(await listGoals(db)).toEqual([
      { id: 'g1', name: 'Laptop', target: 3000000, targetDate: null, accountIds: [cash, 'gs'], baselines: { [cash]: 0, gs: 0 } },
      { id: trip.id, name: 'Japan', target: 500000, targetDate: null, accountIds: [], baselines: {} },
    ]);

    await deleteGoal(db, 'g1');
    expect(await links(db)).toEqual([]);
    expect(await db.getAllAsync('SELECT id FROM accounts')).toHaveLength(2);
  });
});

describe('migration 6: a goal can start from ₱0', () => {
  test('each goal Account gets a starting balance, 0 for links made before', async () => {
    const db = openTestDb();
    await db.execAsync('PRAGMA user_version = 0');
    for (let v = 0; v < 5; v++) await MIGRATIONS[v](db as unknown as SQLiteDatabase);
    await db.execAsync('PRAGMA user_version = 5');
    const cash = (await db.getFirstAsync<{ id: string }>('SELECT id FROM accounts'))!.id;
    await db.runAsync("INSERT INTO goals (id, name, target, target_date, position, created_at, updated_at) VALUES ('g1', 'Laptop', 3000000, NULL, 0, 'now', 'now')");
    await db.runAsync("INSERT INTO goal_accounts (goal_id, account_id) VALUES ('g1', ?)", cash);
    await migrate(db as unknown as SQLiteDatabase);
    expect(await db.getFirstAsync('SELECT baseline FROM goal_accounts')).toEqual({ baseline: 0 });
    await db.runAsync("UPDATE goal_accounts SET baseline = 500000 WHERE goal_id = 'g1'");
    expect(await db.getFirstAsync('SELECT baseline FROM goal_accounts')).toEqual({ baseline: 500000 });
  });
});

describe('migration 7: GCash and Maya Accounts saved as the wrong kind', () => {
  test('an exact name gets its kind and spelling; any other Account is left alone', async () => {
    const db = openTestDb();
    for (let v = 0; v < 6; v++) await MIGRATIONS[v](db);
    await db.execAsync('PRAGMA user_version = 6');
    for (const [id, name, kind] of [['a', 'Gcash ', 'cash'], ['b', 'maya', 'bank'], ['c', 'GCash', 'gcash'], ['d', 'Gcash ni Mama', 'cash']]) {
      await db.runAsync("INSERT INTO accounts (id, name, kind, starting_balance, position, updated_at) VALUES (?, ?, ?, 5000, 1, 'now')", id, name, kind);
    }
    await migrate(db);
    expect(await db.getAllAsync("SELECT id, name, kind, starting_balance AS b, updated_at = 'now' AS same FROM accounts WHERE length(id) = 1 ORDER BY id")).toEqual([
      { id: 'a', name: 'GCash', kind: 'gcash', b: 5000, same: 0 },
      { id: 'b', name: 'Maya', kind: 'maya', b: 5000, same: 0 },
      { id: 'c', name: 'GCash', kind: 'gcash', b: 5000, same: 1 },
      { id: 'd', name: 'Gcash ni Mama', kind: 'cash', b: 5000, same: 1 },
    ]);
    expect(await version(db)).toBe(SCHEMA_VERSION);
  });
});
