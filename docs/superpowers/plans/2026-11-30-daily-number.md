# Daily Number Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home's main number becomes today's number: money in counted Accounts ÷ days until the next allowance or salary. It's fixed for the day, and spending counts down against it.

**Architecture:**
- A pure rule (`src/rules/daily.ts`) computes the result from plain inputs.
- A db loader (`src/db/daily.ts`) gathers those inputs from SQLite on every Home focus. Nothing derived is stored.
- Migration 3 adds the one Account flag, the Allowance Category and three settings.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript, expo-sqlite (plain SQL), Expo Router, Jest (jest-expo; migrations tested on Node's `node:sqlite`).

**Spec:** `docs/superpowers/specs/2026-11-30-daily-number-design.md`. Read it with this plan.

## Global Constraints

- Money is integer centavos. Dates are `YYYY-MM-DD` local text (ADR 0001).
- Migration steps that have shipped are never edited. This work adds step 3 to the end of `MIGRATIONS` in `src/db/migrations.ts`.
- Use only the house components (`src/components/ui.tsx`, `Screen`) and the `src/theme.ts` tokens. No hard-coded colours. Text contrast must be ≥ 4.5:1 (`text` or `muted` for text).
- Red (`colors.danger`) is only for over and negative amounts.
- ₱40 Transport from Quick log stays 4 taps.
- Before each commit, all of these pass: `npx tsc --noEmit`, `npx expo lint` (0 warnings), `npx jest`, `npx expo-doctor`, `npx expo export --platform android`.
- Commits go straight to `main`, end with `Closes #<issue>`, and have **no** Claude attribution line.

## Review Focus

1. **An Entry dated today on an Archived Account.** Archived Accounts never count (spec), so neither their balance nor their Entries move the pool. Test: in Task 1, an Expense from an Account outside `pool` leaves `spent` at 0.
2. **Today is the guessed date exactly.** On that day it's `late`, never a division by 0. Test: in Task 1, `last = 2026-11-05` and `today = 2026-12-05` give `late`.
3. **A negative pool balance at the start of today,** for example an overdrawn GCash. It shows `empty`, never a negative "for today". Test: in Task 1.
4. **The allowance logged with a future date.** Only cycle Income dated on or before today counts. Test: in Task 2, the loader query uses `date <= today`; check it by reading the code (the db layer has no tests by convention).
5. **Restoring a pre-migration-3 Backup.** It upgrades through migration 3 and gets the Allowance Category and the settings. Test: in Task 2, the migration test on a version-2 database.

---

### Task 1: Daily number rule

**Files:**
- Create: `src/rules/daily.ts`
- Test: `src/rules/daily.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type DailyEntry = { kind: 'expense' | 'income' | 'transfer'; amount: number; fee: number | null; accountId: string; toAccountId: string | null; categoryId: string | null };
  export type DailyInput = {
    today: string;                       // YYYY-MM-DD
    pool: ReadonlySet<string>;           // ids of active Accounts with in_daily = 1
    poolBalance: number;                 // sum of their Current balances now, centavos
    todays: readonly DailyEntry[];       // every Entry dated today
    cycleCategoryId: string | null;      // null when the setting is missing or points at no Category
    lastCycleIncome: string | null;      // date of the latest cycle-Category Income dated <= today, any Account
    allowanceSince: string | null;       // fallback setting
  };
  export type Daily =
    | { state: 'ok'; today: number; spent: number; left: number; daysLeft: number; next: string }
    | { state: 'late'; money: number; next: string }
    | { state: 'empty'; money: number; daysLeft: number; next: string }
    | { state: 'setup' }
    | { state: 'noPool' };
  export function nextAllowance(last: string): string;   // last + 1 calendar month, day clamped
  export function dailyNumber(input: DailyInput): Daily;
  ```

- [ ] **Step 1: Write the failing tests in `src/rules/daily.test.ts`.** Use a helper `input(overrides)` with `today: '2026-11-29'`, `pool: new Set(['gcash','cash'])`, `poolBalance: 320000`, `todays: []`, `cycleCategoryId: 'allow'`, `lastCycleIncome: '2026-11-05'`, `allowanceSince: null`. Then:
  - `nextAllowance('2026-11-05')` → `'2026-12-05'`; `('2026-01-31')` → `'2026-02-28'`; `('2028-01-31')` → `'2028-02-29'`; `('2026-12-15')` → `'2027-01-15'`.
  - **Base case:** the base input gives `{ state:'ok', daysLeft: 6, next:'2026-12-05', today: 53300, spent: 0, left: 53300 }`. 320000 / 6 = 53333.3, rounded down to whole pesos = 53300.
  - **Today's spending counts down:** an Expense of 10000 from `gcash` with `poolBalance` 310000 keeps `today` at 53300 (start of today is still 320000), with `spent` 10000 and `left` 43300.
  - **Over:** an Expense of 60000 from `gcash` with `poolBalance` 260000 gives `left` −6700.
  - **Other Income waits until tomorrow:** an Income of 50000 into `gcash` in category `gift` with `poolBalance` 370000 still gives `today` 53300.
  - **Transfers:**
    - A Transfer of 20000 from `gcash` to `savings` (outside the pool) with `poolBalance` 300000 gives `spent` 20000.
    - A Transfer of 20000 with fee 1500 from `gcash` to `cash` with `poolBalance` 318500 gives `spent` 1500.
  - **An Archived or uncounted Account's Expense:** an Expense of 5000 from `old` (not in the pool) gives `spent` 0.
  - **Allowance day:**
    - With `lastCycleIncome` `'2026-11-29'`, an Income of 500000 into `bank` (not in the pool) in `allow`, a Transfer of 500000 from `bank` to `gcash`, and `poolBalance` 820000: `state:'ok'`, `daysLeft` 30, `next` `'2026-12-29'`, `today` 27300 (820000 / 30 = 27333.3 → 27300), `spent` 0.
    - With `lastCycleIncome` `'2026-11-29'` and the Income of 500000 into `gcash` directly, with `poolBalance` 820000: the same result.
  - **A second allowance restarts the cycle** (it's never sent in parts): with `lastCycleIncome` `'2026-11-20'`, `next` is `'2026-12-20'`.
  - **Late:**
    - `today` `'2026-12-05'` with `lastCycleIncome` `'2026-11-05'` gives `{ state:'late', money: 320000, next:'2026-12-05' }`.
    - `today` `'2026-12-09'` is also late.
  - **Empty:** `poolBalance` −5000 gives `{ state:'empty', money: -5000, daysLeft: 6, next:'2026-12-05' }`. So does `poolBalance` 0.
  - **Setup:**
    - `lastCycleIncome: null, allowanceSince: null` gives `{ state:'setup' }`.
    - `cycleCategoryId: null` also gives `setup`.
    - With `lastCycleIncome: null, allowanceSince: '2026-11-10'`, `next` is `'2026-12-10'`.
  - **No pool:** `pool: new Set()` gives `{ state:'noPool' }`. It takes priority over setup.

- [ ] **Step 2: Run it and check it fails.** Run `npx jest src/rules/daily.test.ts`. Expected: FAIL with "Cannot find module './daily'".

- [ ] **Step 3: Implement `nextAllowance` and `dailyNumber` in `src/rules/daily.ts`.**
  - Use `toLocalDate` and `today` from `./dates` for the month step and the day counts.
  - The order of the states: `noPool` → `setup` → `late` (today ≥ next) → `empty` (start ≤ 0) → `ok`.
  - Effect of an Entry on the pool:
    - an Expense is −amount from a pool Account;
    - an Income is +amount into a pool Account;
    - a Transfer is −(amount + fee) when its from-Account is in the pool, and +amount when its to-Account is in the pool.
  - **Start of today:** `poolBalance − Σ effect(todays)`. When last = today, add the inflows into the pool from `todays`: Income into the pool, plus Transfers into the pool from outside it.
  - **Spent:** Expenses from the pool, plus fees on Transfers from the pool, plus the amounts of Transfers from the pool to outside it.
  - **`today`:** `Math.floor(start / daysLeft / 100) * 100`.

- [ ] **Step 4: Run it and check it passes.** Run `npx jest src/rules/daily.test.ts`. Expected: all pass.

- [ ] **Step 5: Run every check in Global Constraints, then commit.** Message: "Daily number rule", ending with `Closes #49`.

---

### Task 2: Data: migration 3, settings, loader, Account switch

**Files:**
- Modify: `src/db/migrations.ts` (add step 3)
- Modify: `src/db/migrations.test.ts` (migration 3 tests)
- Modify: `src/db/settings.ts` (keys)
- Modify: `src/db/accounts.ts` (`inDaily`)
- Create: `src/db/daily.ts`
- Modify: `src/app/accounts/edit.tsx` (switch)
- Modify: `src/app/accounts/index.tsx` (mark uncounted Accounts)

**Interfaces:**
- Consumes: `dailyNumber`, `Daily` and `DailyEntry` from Task 1.
- Produces:
  - `SettingKey` gains `'cycle_kind' | 'cycle_category' | 'allowance_since'`.
  - `Account` gains `inDaily: number` (0 or 1). `listAccounts` returns it, and `addAccount` and `updateAccount` save it.
  - `export type CycleKind = 'allowance' | 'salary'` in `src/db/daily.ts`.
  - `export async function lastCycleIncome(db: SQLiteDatabase, categoryId: string, today: string): Promise<string | null>`
  - `export async function loadDaily(db: SQLiteDatabase, today: string): Promise<{ daily: Daily; kind: CycleKind }>`

- [ ] **Step 1: Write the failing migration tests in `src/db/migrations.test.ts`.** Add a `versionTwoDb()` helper (run `MIGRATIONS[0]` and `[1]`, then set `user_version = 2`). Tests:
  - After `migrate`, every existing Account has `in_daily = 1`.
  - Exactly one Income Category named `Allowance` exists, with icon `family`, at position = the previous max Income position + 1.
  - The setting `cycle_category` equals that Category's id, and `cycle_kind` = `allowance`.
  - If an Income Category named `Allowance` already existed at version 2, there's still exactly one, and `cycle_category` points at it.
  - An empty database migrates to `SCHEMA_VERSION` (now 3), with the Allowance Category and both settings.
  - Update the existing "every default icon set" test, because the Income list is now 5 rows.

- [ ] **Step 2: Run it and check it fails.** Run `npx jest src/db/migrations.test.ts`. Expected: the new tests fail.

- [ ] **Step 3: Add migration step 3.**
  - `ALTER TABLE accounts ADD COLUMN in_daily INTEGER NOT NULL DEFAULT 1 CHECK (in_daily IN (0, 1))`.
  - Insert the Allowance Category if none exists (with `randomUUID()`), then upsert the two settings rows in the same SQL shape as `setSetting`.

- [ ] **Step 4: Run it and check it passes.** Run `npx jest src/db/migrations.test.ts`.

- [ ] **Step 5: Add the settings keys, `inDaily` in `accounts.ts`, and `src/db/daily.ts`.**
  - `lastCycleIncome`: `SELECT MAX(date) FROM entries WHERE kind = 'income' AND category_id = ? AND date <= ?`.
  - `loadDaily`:
    - Read the settings.
    - Check that `cycle_category` names an existing Category, or else pass `null`.
    - Build `pool` and `poolBalance` from `listAccounts` (active and `inDaily === 1`, using `currentBalance`).
    - Read today's Entries with `listEntries(db, { start: today, end: today })`.
    - Call `dailyNumber`.
    - `kind` defaults to `allowance`.

- [ ] **Step 6: Account form:** add a "Counts toward today's number" control bound to `inDaily`. Its look is the builder's call (Chips or a themed `Switch`). On the Accounts list, uncounted Accounts show a muted `NOT IN TODAY'S NUMBER` label.

- [ ] **Step 7: Run every check in Global Constraints, then commit.** Message: "Daily number data", ending with `Closes #50`.

---

### Task 3: Today's number settings screen

**Files:**
- Create: `src/app/daily.tsx`
- Modify: `src/app/_layout.tsx` (`<Stack.Screen name="daily" options={{ headerShown: false }} />`)
- Modify: `src/app/(tabs)/more.tsx` (a LINKS row: `{ title: "Today's number", hint: 'Allowance or salary, and when it last came', href: '/daily' }`)

**Interfaces:**
- Consumes: `getSetting`/`setSetting` with the Task 2 keys, `lastCycleIncome`, `CycleKind`, `listCategories(db, 'income')`.

- [ ] **Step 1: Build the screen** with `Screen` (`crumb: 'KEPLER / MORE'`, `title: "Today's number"`, `back: true`) and these sections, each a `Surface` with a numbered `Label`:
  1. **Money comes in as:** Chips `Allowance` / `Salary`. Choosing one sets `cycle_kind`. If an active Income Category with that exact name exists, it also sets `cycle_category` to it.
  2. **Which Income starts a new cycle:** a Chip for each active Income Category, selected from `cycle_category`. Choosing one sets `cycle_category`.
  3. **Last allowance came on** ("salary" when the kind is salary):
     - If `lastCycleIncome(db, cycle_category, today())` is a date, show it read-only (`shortDate`), with the muted text "From your logged Allowance".
     - Otherwise, show a date button that opens `DateTimePicker` (max today) and sets `allowance_since`. Copy the date-pill pattern from `src/app/entry.tsx`.
  4. **One explanatory line** (`type.bodySmall`): "Today's number is the money in your counted Accounts, divided by the days until your next allowance. It's set each morning; spending counts down from it."

- [ ] **Step 2: Run every check in Global Constraints, then commit.** Message: "Today's number settings", ending with `Closes #51`.

---

### Task 4: Home hero shows today's number

**Files:**
- Modify: `src/app/(tabs)/index.tsx` (the `Hero` component and the Home loader)

**Interfaces:**
- Consumes: `loadDaily(db, today)` → `{ daily, kind }` from Task 2. The month figures stay from `monthSpending` (already loaded).

- [ ] **Step 1: Load `loadDaily(db, date)`** in the existing `useFocusEffect` `Promise.all`, and pass `daily`, `kind` and `spending` to `Hero`.

- [ ] **Step 2: Rebuild `Hero`.** Keep the `Tile`, the `heroBackground`, opening Budget on tap, and the 18 gap. `WORD` is `ALLOWANCE` or `SALARY`, from `kind`.
  - **`ok`:**
    - `Label index={1}` "Today"; `Tag` `${daysLeft} DAY(S) TO ${WORD}`.
    - The big amount is `formatAmount(left)`, or a red `formatAmount(-left)` followed by " over today" when `left < 0`.
    - A `bodySmall` line: `left of ${formatAmount(today)} today`.
    - `ProgressTrack fraction={spent / today}`, with `over={left < 0}` (fraction 1 when `today` is 0).
  - **`late`:** `Tag` `${WORD} LATE` (tone danger). The big amount is `formatAmount(money)`. Text: `Your ${word} is late. Go easy.`
  - **`empty`:** the big amount is ₱0. Text: `Nothing to spread until your ${word}.`
  - **`setup`:** the text `When did your last ${word} come? ›`. The Tile opens `/daily`.
  - **`noPool`:** the text `Pick which Accounts count ›`. The Tile opens `/accounts`.
  - **The month line,** under a hairline in every state: mono `MONTH  ${spent} / ${budget}` and `${pct}%`, or `No monthly budget ›` when `budget === null`.

- [ ] **Step 3: Check that ₱40 Transport from Quick log is still 4 taps** (the Quick log code is unchanged). Then run every check in Global Constraints and commit. Message: "Today's number on Home", ending with `Closes #52`.
