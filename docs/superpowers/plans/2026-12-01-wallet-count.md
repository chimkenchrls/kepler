# Wallet Count Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The user counts an Account's real money; the gap from Kepler's balance is logged with one tap as an Untracked Expense or Income, so balances and today's number stay right.

**Architecture:**
- A pure rule (`src/rules/count.ts`) turns expected and counted centavos into the gap.
- Migration 4 adds the two Untracked Categories and two settings that hold their ids.
- A Count screen saves one ordinary Entry with the existing `addEntry`. Nothing new is stored about counts.

**Tech Stack:** Expo SDK 58, React Native 0.88, TypeScript, expo-sqlite (plain SQL), Expo Router, Jest (jest-expo; migrations tested on Node's `node:sqlite`).

**Spec:** `docs/superpowers/specs/2026-12-01-wallet-count-design.md`. Read it with this plan.

## Global Constraints

- Money is integer centavos. Dates are `YYYY-MM-DD` local text (ADR 0001); "today" comes from `today()` in `src/rules/dates.ts`.
- Migration steps that have shipped are never edited. This work adds step 4 to the end of `MIGRATIONS` in `src/db/migrations.ts`.
- Use only the house components (`src/components/ui.tsx`, `Chip`/`Chips`, `Screen`) and the `src/theme.ts` tokens. No hard-coded colours. Text contrast ≥ 4.5:1 (`text` or `muted` for text).
- Red (`colors.danger`) is only for over and negative amounts.
- ₱40 Transport from Quick log stays 4 taps.
- Before each commit, all of these pass: `npx tsc --noEmit`, `npx expo lint` (0 warnings), `npx jest`, `npx expo-doctor`, `npx expo export --platform android`.
- Commits go straight to `main`, end with `Closes #<issue>`, and have **no** Claude attribution line.

## Review Focus

1. **Counted ₱0 (an empty wallet).** It's a real count: the whole balance is logged as Untracked. Test: Task 1, `countGap(41500, 0)` → expense ₱415.
2. **The Account's balance is already negative** (an overdrawn bank). Counting ₱0 gives an Income gap, not a negative Expense. Test: Task 1, `countGap(-5000, 0)` → income 5000.
3. **Double-tapping "Log".** It must save one Entry. Task 3: the button is disabled while saving.
4. **The Untracked setting points at an archived or deleted Category.** No chip is preselected and "Log" waits for a pick; it never saves onto an archived Category. Task 3: preselect only when the id is among the active Categories of that type.
5. **A database that already has a Category named "Untracked"** of either type. It's reused, not duplicated. Test: Task 2.

---

### Task 1: Count rule

**Files:**
- Create: `src/rules/count.ts`
- Test: `src/rules/count.test.ts`

**Interfaces:**
- Produces: `export type CountGap = { kind: 'expense' | 'income'; amount: number } | { kind: 'none' }` and `export function countGap(expected: number, counted: number): CountGap` (centavos in, centavos out; `amount` always > 0).

- [ ] **Step 1: Write the failing tests** in `src/rules/count.test.ts`:
  - `countGap(124000, 105000)` → `{ kind: 'expense', amount: 19000 }`
  - `countGap(41500, 0)` → `{ kind: 'expense', amount: 41500 }` (empty wallet)
  - `countGap(100000, 106000)` → `{ kind: 'income', amount: 6000 }`
  - `countGap(-5000, 0)` → `{ kind: 'income', amount: 5000 }` (overdrawn)
  - `countGap(50000, 50000)` → `{ kind: 'none' }`
- [ ] **Step 2: Run** `npx jest src/rules/count.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `countGap`** in `src/rules/count.ts`, with a one-line doc comment.
- [ ] **Step 4: Run** `npx jest src/rules/count.test.ts`. Expected: PASS.
- [ ] **Step 5: Run every check in Global Constraints, then commit** "Wallet count rule", ending with `Closes #<issue>`.

### Task 2: Data: migration 4 and the Untracked settings

**Files:**
- Modify: `src/db/migrations.ts` (append step 4)
- Modify: `src/db/settings.ts` (`SettingKey`)
- Test: `src/db/migrations.test.ts`

**Interfaces:**
- Produces: `SettingKey` gains `'untracked_expense' | 'untracked_income'`. After migration 4, each holds the id of the Category of that type named `Untracked`.

- [ ] **Step 1: Write the failing tests** in a new `describe('migration 4: wallet count')`, with a `versionThreeDb()` helper shaped like `versionTwoDb()` (runs `MIGRATIONS[0..2]`, sets `user_version = 3`):
  - `'adds Untracked at the end of the Expense and Income lists, with both settings'`: insert an Expense Category at position 9 and an Income one at position 7; after `migrate`, the Expense `Untracked` row is `{ icon: 'wallet', position: 10 }`, the Income one `{ icon: 'wallet', position: 8 }`, and `untracked_expense` / `untracked_income` equal their ids.
  - `'uses Categories already named Untracked instead of adding others'`: pre-insert `('mine-e', 'Untracked', 'expense', 3)` and `('mine-i', 'Untracked', 'income', 2)`; after `migrate` there's exactly one of each and the settings are `'mine-e'` / `'mine-i'`.
  - `'an empty database migrates all the way, with both Untracked Categories and settings'`, ending with `expect(await version(db)).toBe(4)`.
  - Change migration 3's last test from `toBe(3)` to `toBe(SCHEMA_VERSION)` (that test only changes; step 3 itself stays untouched).
- [ ] **Step 2: Run** `npx jest src/db/migrations.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Append step 4** with the comment `// 4: wallet count. An Untracked Category of each type takes the gap a count finds.` Same shape as step 3: for each type, `INSERT … SELECT … WHERE NOT EXISTS` at `MAX(position) + 1` with icon `wallet`, read the id back, and upsert the setting with the inline `INSERT … ON CONFLICT (key)` (not `setSetting`). Add the two keys to `SettingKey`.
- [ ] **Step 4: Run** `npx jest src/db/migrations.test.ts`. Expected: PASS.
- [ ] **Step 5: Run every check in Global Constraints, then commit** "Wallet count data", ending with `Closes #<issue>`.

### Task 3: Count screen and its entry points

**Files:**
- Create: `src/app/count.tsx`
- Modify: `src/app/_layout.tsx` (add `<Stack.Screen name="count" options={{ headerShown: false }} />` next to `daily`)
- Modify: `src/app/(tabs)/index.tsx` (`AccountsTile`)
- Modify: `src/app/accounts/edit.tsx`

**Interfaces:**
- Consumes: `countGap`, `CountGap` (Task 1); `getSetting(db, 'untracked_expense' | 'untracked_income')` (Task 2); `listAccounts`, `currentBalance`, `listCategories(db, type)`, `addEntry(db, entry: ValidEntry)`, `parseAmount(text, { allowZero: true })`, `formatAmount`, `today()`.
- Produces: route `/count`, optional param `accountId`.

- [ ] **Step 1: Build `src/app/count.tsx`**, header crumb `KEPLER / ACCOUNTS`, title `Count`:
  - Account chips: active Accounts. Preselect `accountId` if it's active, else the first active `cash` Account, else the first active Account.
  - `Kepler thinks` + `formatAmount(currentBalance(account))`; `You counted` + an `Input` (`keyboardType="decimal-pad"`, autofocus). Show `parseAmount`'s error under it when the text isn't empty and invalid.
  - The gap line from `countGap`: `₱190 untracked` (expense), `₱60 more than expected` (income), `Matches. Nothing to log.` (none).
  - For expense/income: chips of the active Categories of that type; preselect the id from the matching setting only if it's in that list.
  - The Pill: `Log ₱190` saves `{ kind, amount, date: today(), accountId, categoryId, note: \`Wallet count: counted ${formatAmount(counted)}\` }` with `addEntry`, then `router.back()`. It's disabled while saving, while the amount is invalid, and while no Category is picked. On `none` it reads `Done` and only goes back.
- [ ] **Step 2: Home entry point.** In `AccountsTile`, add a small mono `COUNT` button (a `Pressable`, `hitSlop={12}`, `accessibilityRole="button"`, `accessibilityLabel="Count cash"`) that does `router.push('/count')`. It must not also open Accounts.
- [ ] **Step 3: Account form entry point.** In `src/app/accounts/edit.tsx`, when editing an active Account, an outline Pill `Count this Account` pushing `{ pathname: '/count', params: { accountId: id } }`.
- [ ] **Step 4: Check that ₱40 Transport from Quick log is still 4 taps** (Quick log code unchanged), run every check in Global Constraints, and commit "Wallet count screen", ending with `Closes #<issue>`.
