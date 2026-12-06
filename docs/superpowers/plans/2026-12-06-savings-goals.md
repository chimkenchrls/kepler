# Savings goals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Savings goals whose progress is the balance of the Accounts the money sits in, shown at the top of the Accounts tab and edited in a goal form.

**Architecture:** Migration 5 adds `goals` and `goal_accounts` (one goal per Account, cascading deletes). `src/db/goals.ts` reads and saves them; pure functions in `src/rules/goals.ts` turn a goal and its Accounts' balances (`currentBalance`) into what a tile shows, and validate the form. A new route `src/app/goals/edit.tsx` mirrors the Account form; the Accounts tab gains a Goals section.

**Tech Stack:** Expo SDK 58, Expo Router, expo-sqlite, `@react-native-community/datetimepicker` (already installed), Jest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-savings-goals-design.md`

## Global Constraints

- No new dependencies. Amounts in centavos; screen formatting through `useAmounts()` (₱•••• under Hide balances). Bars, percentages, "Reached!" and "Target date passed" stay visible under Hide balances.
- Saved = sum of `currentBalance` (`src/rules/balance.ts`) of the goal's Accounts, exactly what the Accounts tab shows.
- One Account in at most one goal (enforced by the database). Deleting a goal never changes Accounts or Entries.
- Old migration steps are never edited; the new one is appended. Backups copy the whole database and are migrated on restore, so no Backup code changes beyond the status check.
- Monochrome theme in Dark and Light via `useTheme`/`useStyles`; routes only in `src/app/`.
- Run `npx expo lint`, `npx tsc --noEmit` and `npm test` before calling a task done.

## Review Focus

1. **Saving more than the target** (₱31,200 of ₱30,000): the bar is full, the text shows ₱31,200, the tile says Reached!, and no per-month line. (Task 2 test.)
2. **A goal whose Accounts are overdrawn** (sum below ₱0): the bar and percent show 0, not a negative bar. (Task 2 test.)
3. **Target date this month or today**: the per-month amount is the whole remainder (one month), never a division by zero; a date before today says "Target date passed". (Task 2 tests.)
4. **Picking an Account already in another goal**: the chip is disabled with that goal's name, and the database refuses a second link anyway. (Task 1 migration test; Task 3 form.)
5. **The goal's only Account deleted**: the goal remains with "Pick an Account for this goal", and saving the form without picking one is refused. (Task 1 cascade test; Task 2 validation test; manual check in Task 3.)

---

### Task 1: Goals in the database

**Files:**
- Modify: `src/db/migrations.ts` (append step 5), `src/db/migrations.test.ts`
- Create: `src/db/goals.ts`
- Modify: `src/db/backup.ts` (`getBackupStatus` includes `goals`)

**Interfaces:**
- Produces, in `src/db/goals.ts`:
  - `export type Goal = { id: string; name: string; target: number; targetDate: string | null; accountIds: string[] }`
  - `export async function listGoals(db: SQLiteDatabase): Promise<Goal[]>` (by `position`)
  - `export async function saveGoal(db: SQLiteDatabase, goal: Omit<Goal, 'id'> & { id?: string }): Promise<void>` (one transaction: insert at the end of the list or update, then replace its links; sets `updated_at`)
  - `export async function deleteGoal(db: SQLiteDatabase, id: string): Promise<void>`

- [x] **Step 1: Write the failing migration tests in `src/db/migrations.test.ts`**

Use the file's `openTestDb()` and run `PRAGMA foreign_keys = ON` first (the app's `migrate` turns it on).

```ts
test('step 5 adds goals and their Accounts')
  // after migrate: inserting a goal (target 3000000, target_date null) and a goal_accounts row for an existing Account works
test('an Account can belong to only one goal')
  // a second goal_accounts row with the same account_id throws
test('deleting a goal or an Account removes its links')
  // DELETE FROM goals → its goal_accounts rows are gone, the Account stays;
  // DELETE FROM accounts (an Account with no Entries) → its goal_accounts row is gone, the goal stays
test('a target must be above zero')  // target 0 throws (CHECK)
```

Update any existing assertion on `SCHEMA_VERSION` / the final `user_version` to 5.

- [x] **Step 2: Run them and see them fail**

Run: `npx jest src/db/migrations.test.ts`
Expected: the new tests FAIL (no `goals` table).

- [x] **Step 3: Append migration step 5 in `src/db/migrations.ts`**

```sql
CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  target INTEGER NOT NULL CHECK (target > 0),
  target_date TEXT,
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE goal_accounts (
  goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts(id) ON DELETE CASCADE,
  PRIMARY KEY (goal_id, account_id)
);
```

With the comment `// 5: savings goals. A goal's progress is the balance of its Accounts; an Account belongs to at most one goal.`

- [x] **Step 4: Implement `src/db/goals.ts` and add `UNION ALL SELECT MAX(updated_at) FROM goals` to `getBackupStatus` in `src/db/backup.ts`**

- [x] **Step 5: Run every check**

Run: `npx jest src/db && npx expo lint && npx tsc --noEmit && npm test`
Expected: all pass.

- [x] **Step 6: Commit**

```bash
git add src/db/migrations.ts src/db/migrations.test.ts src/db/goals.ts src/db/backup.ts
git commit -m "Goals: tables and saving"
```

---

### Task 2: What a goal shows, and the form's rules

**Files:**
- Create: `src/rules/goals.ts`, `src/rules/goals.test.ts`

**Interfaces:**
- Consumes: `percent` from `src/rules/spending.ts`; `parseAmount` from `src/rules/money.ts`.
- Produces, in `src/rules/goals.ts`:
  - `export type GoalStatus = { noAccounts: boolean; saved: number; fraction: number; percent: string; reached: boolean; passed: boolean; perMonth: number | null; byMonth: string | null }`
    - `fraction` 0–1 for the bar (negative saved → 0, above target → 1); `percent` is `percent(fraction)`; `byMonth` is the target date's YYYY-MM when `perMonth` is set.
  - `export function goalStatus(goal: { target: number; targetDate: string | null }, balances: readonly number[], todayDate: string): GoalStatus`
  - `export function monthsLeft(todayDate: string, targetDate: string): number` — calendar months from today's month to the target's month (Dec → Jun = 6), at least 1.
  - `export function goalRefusal(form: { name: string; targetText: string; accountIds: readonly string[] }): { ok: true; name: string; target: number } | { ok: false; error: string }`

- [x] **Step 1: Write the failing tests in `src/rules/goals.test.ts`**

```ts
describe('goalStatus', () => {
  const goal = { target: 3000000, targetDate: '2027-06-15' };
  test('adds up its Accounts and works out the share')
    // balances [1000000, 200000], today '2026-12-06' → saved 1200000, fraction 0.4, percent '40%', reached false
  test('says how much a month reaches the target on time, rounded up to the peso')
    // left 1800000 over monthsLeft 6 → perMonth 300000, byMonth '2027-06';  left 1000001 over 6 → perMonth 166700
  test('is reached at or above the target, with no per-month line')
    // balances [3120000] → saved 3120000, fraction 1, percent '100%', reached true, perMonth null
  test('counts an overdrawn total as nothing for the bar')
    // balances [-50000] → saved -50000, fraction 0, percent '0%'
  test('asks for the whole remainder when the target is this month')
    // targetDate '2026-12-31', today '2026-12-06' → perMonth = what's left
  test('says the target date passed, with no per-month line')
    // targetDate '2026-12-01', today '2026-12-06' → passed true, perMonth null;  targetDate = today → passed false
  test('has no per-month line without a target date')  // targetDate null → perMonth null, byMonth null, passed false
  test('knows when it has no Accounts')                // balances [] → noAccounts true, saved 0
});

describe('monthsLeft', () => {
  test('counts calendar months, at least one')  // ('2026-12-06','2027-06-15') → 6; ('2026-12-06','2026-12-31') → 1
});

describe('goalRefusal', () => {
  test('needs a name, a target above zero and an Account')
    // name '  ' → 'Give the goal a name.'; targetText '0' → a refusal; accountIds [] → 'Pick at least one Account.'
  test('trims the name and returns the target in centavos')
    // { name: ' Laptop ', targetText: '30,000', accountIds: ['a'] } → { ok: true, name: 'Laptop', target: 3000000 }
});
```

- [x] **Step 2: Run them and see them fail**

Run: `npx jest src/rules/goals.test.ts`
Expected: FAIL, cannot find `./goals`.

- [x] **Step 3: Implement `src/rules/goals.ts`**

`perMonth = Math.ceil((target - saved) / monthsLeft / 100) * 100`. `passed` when `targetDate < todayDate` and not reached. A target of zero or less never reaches `goalRefusal`'s ok path (`parseAmount` without `allowZero`).

- [x] **Step 4: Run them and see them pass**

Run: `npx jest src/rules/goals.test.ts && npx tsc --noEmit`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add src/rules/goals.ts src/rules/goals.test.ts
git commit -m "Goals: progress, per month, and the form's rules"
```

---

### Task 3: The Goals section and the goal form

**Files:**
- Create: `src/app/goals/edit.tsx`
- Modify: `src/app/_layout.tsx` (`<Stack.Screen name="goals/edit" options={{ headerShown: false }} />` next to `accounts/edit`)
- Modify: `src/app/(tabs)/accounts.tsx`
- Modify: `GLOSSARY.md`, `docs/vision.md`, `CLAUDE.md` (Step 6)

**Interfaces:**
- Consumes: `listGoals`, `saveGoal`, `deleteGoal`, `Goal` (Task 1); `goalStatus`, `goalRefusal` (Task 2); `listAccounts` and `currentBalance` (existing).
- Produces: route `/goals/edit?id=<goalId>` (no `id` = new goal).

- [x] **Step 1: Build `src/app/goals/edit.tsx`, copying the structure of `src/app/accounts/edit.tsx`**

- Header `crumb: id ? 'KEPLER / EDIT GOAL' : 'KEPLER / NEW GOAL'`, `back: true`.
- Fields: Name (`Input`), Target (₱) (`Input`, `keyboardType="decimal-pad"`), Target date: a row showing "No date" or the date (`dateStamp`) that opens `DateTimePicker` (`mode="date"`, `minimumDate={new Date()}`, no maximum), plus "Clear" when set. Accounts: `Chips` of active Accounts plus Accounts already linked to this goal even if archived (label `"{name} (archived)"`); an Account linked to another goal gets `disabled` and the label `"{name} · {other goal}"`.
- Note under the chips when any selected Account has `inDaily === 1`: "This Account counts in today's number, so its savings look spendable. You can switch that off in the Account."
- Save: `goalRefusal`; on error show it like the Account form (`text(error)`); on ok `saveGoal` then `router.back()`.
- Editing: **Delete goal** (outline `Pill`) with `Alert.alert('Delete this goal?', 'Your Accounts and Entries stay as they are.', [Cancel, Delete (destructive)])` → `deleteGoal` → `router.back()`.

- [x] **Step 2: Add the Goals section to `src/app/(tabs)/accounts.tsx`**

- Load `listGoals` alongside `listAccounts` (same focus reload).
- Above the Accounts list: `Label` "Goals", then one `Tile` per goal → `router.push({ pathname: '/goals/edit', params: { id } })`. Balances for `goalStatus` come from the loaded Accounts via `currentBalance`, matched by `accountIds`.
  - No Accounts: "Pick an Account for this goal".
  - Otherwise: name; `"{amount(saved)} of {amount(target)} · {percent}"`; `ProgressTrack` with `fraction`; then one of "Reached! {amount(saved)} saved", "{amount(perMonth)} a month to reach it by {monthLabel(byMonth)}", "Target date passed", or nothing.
  - `accessibilityLabel` as one sentence of the visible text, hint "Edit goal".
- Then `Pill` "Add goal" → `/goals/edit`. With no goals, a `Text` hint above it: "Save toward something: pick the Account its money sits in."

- [x] **Step 3: Run every check**

Run: `npx expo lint && npx tsc --noEmit && npm test`
Expected: all pass.

- [x] **Step 4: Commit**

```bash
git add src/app/goals src/app/_layout.tsx "src/app/(tabs)/accounts.tsx"
git commit -m "Goals: the Goals section and the goal form"
```

- [x] **Step 5: Try it in Expo Go with the user (`npx expo start`)**

Expected, each checked on the phone:
- Add goal "Laptop", ₱30,000, a June date, your GSave: the tile shows its balance, the percent, the bar, and "… a month to reach it by June 2027".
- Log a Transfer into GSave: the goal's saved amount and the Account's balance go up together.
- The form greys out an Account already in another goal; the today's-number note shows for an Account that counts in it.
- Clearing the date removes the per-month line; a goal at or above its target says Reached!.
- Delete a goal: the Account and its Entries are unchanged.
- Hide balances: amounts ₱••••, bars and percentages stay. Dark and Light look right.

- [x] **Step 6: Record it in the docs and commit**

- `GLOSSARY.md`: "**Goal**: something the user saves toward: a name, a target and maybe a date, with the Accounts its money sits in. Its progress is those Accounts' balances. _Avoid_: Envelope, pot, jar."
- `docs/vision.md` → Decided: "**Savings goals** (2026-12-06): a goal is a target (and maybe a date) plus the Accounts its money sits in; progress is their balance, shown at the top of the Accounts tab with a per-month amount when there's a date. One goal per Account; no earmarks inside spending Accounts. Full design: `docs/superpowers/specs/2026-12-06-savings-goals-design.md`."
- `CLAUDE.md` current phase line: savings goals built; export next, then the development build (bill reminders after it).

```bash
git add GLOSSARY.md docs/vision.md CLAUDE.md
git commit -m "Docs: savings goals built"
```
