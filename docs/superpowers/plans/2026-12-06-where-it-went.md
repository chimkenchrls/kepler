# Where it went Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Where it went" screen showing one month's spending by Category, biggest first, with a drill-down to each Category's Entries, opened from a summary tile on the Budget tab.

**Architecture:** One pure function in `src/rules/spending.ts` groups a month's `EntryRow`s with the same counting as the Budget tab's `spentIn`/`spentOn` (Expenses by Category, Transfer Fees under the built-in Fees Category). A small loader in `src/db/spending.ts` feeds it. Two new Expo Router screens under `src/app/spending/` show the lines and the drill-down; the Budget tab gains one tile.

**Tech Stack:** Expo SDK 58, Expo Router, expo-sqlite, Jest (`jest-expo`). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-where-it-went-design.md`

## Global Constraints

- No new dependencies; bars are plain Views (like `ProgressTrack` in `src/components/ui.tsx`).
- Amounts are centavos in logic; format on screen with `useAmounts()` (`amount`, `label`), so Hide balances shows ₱••••. Shares and bars stay visible under Hide balances.
- Counting must equal the Budget tab's: the total equals `spentIn(entries)`; each line equals `spentOn(entries, categoryId, feesId)` (`src/rules/budget.ts`).
- Categories with zero spending are left out; archived Categories with spending are shown; "Untracked" is a normal Category.
- Monochrome theme, Dark and Light, via `useTheme`/`useStyles`. Routes only in `src/app/`; other code outside it.
- Run `npx expo lint`, `npx tsc --noEmit` and `npm test` before calling a task done.

## Review Focus

1. **A Category under 1% of the month** (e.g. ₱20 of ₱16,200) shows "<1%", not "0%". (Task 1 test.)
2. **A Transfer with a fee in the Fees list** shows the fee (e.g. −₱15) as its amount, not the ₱5,000 moved; the Entries tab still shows ₱5,000. (Task 1 test for the filter; Task 2 `EntryItem` prop, manual check in Task 3.)
3. **A month with no Monthly budget** still shows the Budget tile (current month under the "Set a monthly budget" form; past month under "No Monthly budget in …"). (Task 3, manual check.)
4. **Editing or deleting an Entry from the drill-down** updates the drill-down and Where it went when you come back, and an emptied Category shows a line, not an error. (Task 2 focus reloads, manual check in Task 3.)
5. **Switching months quickly** never shows the previous month's lines under the new month's title. (Task 2: rows remember their month, like the Entries tab's `loaded` state.)

---

### Task 1: Counting and loading

**Files:**
- Create: `src/rules/spending.ts`, `src/rules/spending.test.ts`
- Create: `src/db/spending.ts`

**Interfaces:**
- Produces, in `src/rules/spending.ts`:
  - `export type FeesCategory = { id: string; name: string; icon: string | null }`
  - `export type SpendingLine = { categoryId: string; name: string; icon: string | null; amount: number; share: number }` (centavos; share 0–1)
  - `export function whereItWent(entries: readonly EntryRow[], fees: FeesCategory): { total: number; lines: SpendingLine[] }`
  - `export function entriesIn(entries: readonly EntryRow[], categoryId: string, feesId: string): EntryRow[]` (keeps input order)
  - `export function percent(share: number): string` (`'38%'`, `'<1%'` for 0 < share < 0.005, `'0%'` for 0)
  - `export function topShares(lines: readonly SpendingLine[], n = 3): string` (`'Food 38% · Transport 18% · Shopping 15%'`)
- Produces, in `src/db/spending.ts`:
  - `export async function loadSpending(db: SQLiteDatabase, month: string): Promise<{ entries: EntryRow[]; fees: FeesCategory }>` (`listEntries(db, monthRange(month))` and `SELECT id, name, icon FROM categories WHERE built_in = 1`)

- [ ] **Step 1: Write the failing tests in `src/rules/spending.test.ts`**

Build `EntryRow`s with a small helper (see `src/rules/orbi.test.ts` for the shape). Fees = `{ id: 'fees', name: 'Fees', icon: 'fees' }`.

```ts
describe('whereItWent', () => {
  test('groups Expenses by Category, biggest first, with shares')
    // food 600000 + 20000, transport 290000 → total 910000; lines [food 620000, transport 290000]; food.share ≈ 620000/910000
  test('counts Transfer fees under Fees and ignores Income and the amount moved')
    // transfer amount 500000 fee 1500, income 1000000, expense food 10000 → total 11500; lines [food 10000, fees 1500 with name 'Fees', icon 'fees']
  test('adds Expenses filed under Fees to the fee total')
    // expense categoryId 'fees' 2000 + transfer fee 1500 → one fees line 3500
  test('leaves out zero spending and an empty month')
    // only income → { total: 0, lines: [] }
  test('keeps archived Categories with spending')  // a row whose categoryName is an archived Category still gets a line
  test('breaks ties by name')                      // two lines of 5000 → alphabetical
  test('agrees with the Budget tab')
    // for a mixed month: total === spentIn(entries); every line.amount === spentOn(entries, line.categoryId, 'fees'); sum of line amounts === total
});

describe('entriesIn', () => {
  test('returns the Category\'s Expenses in the given order')
  test('for Fees, returns Transfers with a fee and Expenses under Fees, not Transfers without one')
});

describe('percent', () => {
  test('rounds to whole percent')  // 0.384 → '38%', 1 → '100%'
  test('says <1% for a sliver and 0% for nothing')  // 0.004 → '<1%', 0 → '0%'
});

describe('topShares', () => {
  test('joins the top three')  // → 'Food 38% · Transport 18% · Shopping 15%'
  test('uses fewer when there are fewer, and empty for none')  // one line → 'Food 100%'; [] → ''
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npx jest src/rules/spending.test.ts`
Expected: FAIL, cannot find `./spending`.

- [ ] **Step 3: Implement `src/rules/spending.ts`, then `loadSpending` in `src/db/spending.ts`**

Group by `e.kind === 'transfer' ? fees.id : e.categoryId`, counting Expense amounts and Transfer fees only (the rule in `spentIn`). A line's name and icon come from its Entries, or from `fees` for the Fees id.

- [ ] **Step 4: Run them and see them pass**

Run: `npx jest src/rules/spending.test.ts && npx tsc --noEmit`
Expected: PASS, no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/rules/spending.ts src/rules/spending.test.ts src/db/spending.ts
git commit -m "Where it went: count a month's spending by Category"
```

---

### Task 2: The two screens

**Files:**
- Create: `src/app/spending/_layout.tsx`, `src/app/spending/index.tsx`, `src/app/spending/[categoryId].tsx`
- Modify: `src/app/_layout.tsx` (register `spending` in the root Stack, `headerShown: false`, like `settings`)
- Modify: `src/components/EntryItem.tsx` (optional `spent` prop)

**Interfaces:**
- Consumes: `loadSpending`, `whereItWent`, `entriesIn`, `percent` from Task 1.
- Produces:
  - Route `/spending?month=YYYY-MM` (Where it went) and `/spending/[categoryId]?month=YYYY-MM` (drill-down).
  - `EntryItem` gains `spent?: number` (centavos): when set, the row's amount shows `amount(-spent)` instead of its signed amount. The Entries tab passes nothing and is unchanged.

- [ ] **Step 1: Add the layout and register it**

`src/app/spending/_layout.tsx` is a copy of `src/app/settings/_layout.tsx`'s `Stack` (no `unstable_settings` anchor needed). In `src/app/_layout.tsx` add `<Stack.Screen name="spending" options={{ headerShown: false }} />` next to `settings`.

- [ ] **Step 2: Build `src/app/spending/index.tsx` (Where it went)**

- `month` from `useLocalSearchParams` (default: current month), kept in state so the header's `MonthSwitcher` can change it.
- `Screen header={{ title: 'Where it went', back: 'BACK', right: <MonthSwitcher … /> }}`.
- Load with `useFocusEffect` like `src/app/(tabs)/entries.tsx`: a `live` flag, and state that remembers which month it holds (`{ month, entries, fees } | null`), so nothing shows until the picked month is in.
- Top `Surface`: `Label` with the month's name, then the total (`amount(total)`, `label(total)` for accessibility) and "spent".
- Each line: one `Pressable` row with `CategoryIcon`, name, `amount(line.amount) · percent(line.share)`, a chevron, and a bar `amount / lines[0].amount` wide (4–6 px high, `t.colors.text` fill on `t.colors.line` track). `accessibilityLabel`: `` `${name}, ${label(amount)}, ${percent(share)} of spending` ``, `accessibilityHint` "Shows its entries". Press → `router.push({ pathname: '/spending/[categoryId]', params: { categoryId, month } })`.
- No spending: a `Surface` with "No spending in {monthLabel(month)}."

- [ ] **Step 3: Build `src/app/spending/[categoryId].tsx` (drill-down)**

- `categoryId` and `month` from params. Same focus-reload pattern.
- Title: the Category's name (from the line, or from `fees` for the Fees id, or the first Entry); `back: 'BACK'`; under the header a `Surface` with "{monthLabel(month)}" and the Category's total.
- Rows: `entriesIn(entries, categoryId, fees.id)` in one `Surface` card with `EntryItem` (`divider={i > 0}`), passing `spent={e.fee ?? undefined}` for Transfers.
- Empty (the last Entry was edited away): "Nothing in this Category in {monthLabel(month)}."

- [ ] **Step 4: Add `spent?: number` to `EntryItem`**

- [ ] **Step 5: Run every check**

Run: `npx expo lint && npx tsc --noEmit && npm test`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add src/app/spending src/app/_layout.tsx src/components/EntryItem.tsx
git commit -m "Where it went: the screen and each Category's entries"
```

---

### Task 3: The Budget tile, then try it on the phone

**Files:**
- Modify: `src/app/(tabs)/budget.tsx`
- Modify: `docs/vision.md`, `CLAUDE.md`

**Interfaces:**
- Consumes: `loadSpending`, `whereItWent`, `topShares` from Task 1; the `/spending` route from Task 2.

- [ ] **Step 1: Load the lines with the Budget tab's data**

In `load`, also `loadSpending(db, month)` and keep `whereItWent(...).lines` in state (same `Promise.all`).

- [ ] **Step 2: Add a `WhereItWentTile` in `src/app/(tabs)/budget.tsx`**

- A `Tile` (from `ui.tsx`) with `Label` "Where it went", the `topShares(lines)` text, and a chevron; press → `router.push({ pathname: '/spending', params: { month } })`. `accessibilityLabel` "Where it went: " + the shares.
- Rendered only when `lines.length > 0`, in three places: right after `<Hero …/>`; after the form's Save row when `openForm?.kind === 'budget' && budget === null`; right after the "No Monthly budget in …" `Surface`.

- [ ] **Step 3: Run every check**

Run: `npx expo lint && npx tsc --noEmit && npm test`
Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add "src/app/(tabs)/budget.tsx"
git commit -m "Where it went: open it from the Budget tab"
```

- [ ] **Step 5: Try it in Expo Go with the user (`npx expo start`)**

Expected, each checked on the phone:
- The Budget tile shows the top three shares; tapping it opens Where it went on that month.
- Every Category spent on is listed, biggest first, and the total matches the Budget hero's "spent".
- Tapping a Category lists its Entries; editing one and coming back updates both screens.
- The Fees list shows each Transfer's fee as its amount; the Entries tab still shows the amount moved.
- Switching to a past month works on both screens; a month with nothing says so.
- A month without a Monthly budget still shows the tile.
- Hide balances shows ₱•••• but keeps the percentages and bars.
- Dark and Light both look right.

- [ ] **Step 6: Record it in the docs and commit**

- `docs/vision.md` → Decided: "**Where it went** (2026-12-06): Phase 4's first chart, a screen of one month's spending by Category, biggest first, with each Category's Entries a tap away, opened from the Budget tab; counted the same way as the Budget tab. Full design: `docs/superpowers/specs/2026-12-06-where-it-went-design.md`."
- `CLAUDE.md` current phase line: Where it went is built; the rest of Phase 4 (reminders, goals, export) next, one at a time.

```bash
git add docs/vision.md CLAUDE.md
git commit -m "Docs: Where it went built"
```
