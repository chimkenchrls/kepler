# Export to CSV Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One button on the Backup screen exports every Entry as a CSV file that opens cleanly in Google Sheets.

**Architecture:** A pure function in `src/rules/export.ts` turns `EntryRow[]` into CSV text. A small `src/db/export.ts` loads all Entries with the existing `listEntries` and writes the text to a cache file, the same way `writeBackup` does. The Backup screen gets an "Export to CSV" card with the same two buttons as Backup.

**Tech Stack:** Expo SDK 58, TypeScript, expo-sqlite, expo-file-system (`File`, `Paths`, `Directory`), expo-sharing, Jest.

**Spec:** `docs/superpowers/specs/2026-12-06-export-csv-design.md`

## Global Constraints

- No new dependencies.
- Header row, exactly: `Date,Type,Amount,Category,Account,To account,Note`
- File name: `kepler-entries-YYYY-MM-DD.csv` (today's local date, from `today()` in `src/rules/dates`).
- Amount: pesos with two decimals, no ₱ sign, no thousands separator (`4050` centavos → `40.50`).
- Type values: `Expense`, `Income`, `Transfer`.
- Fee row note, exactly: `Fee on transfer to <To account name>`.
- Exporting must not write the `last_backup` setting.
- Run `npx expo lint`, `npx tsc --noEmit` and `npm test` before calling a task done.

## Review Focus

1. A note, Account name or Category name containing a comma, a double quote or a line break: it must stay in one cell. Pinned in Task 1 (`quotes fields...`).
2. No Entries yet: the file is just the header row. Pinned in Task 1 (`header only when there are no Entries`).
3. Cancelling the folder picker on "Save to phone": nothing is written and no error shows. This is a manual check in Task 2.
4. Amounts that floating-point maths could round wrong (`115` → `1.15`, `100000000000` → `1000000000.00`). Pinned in Task 1 (`writes pesos with two decimals`).
5. A Transfer without a fee: one row only, with no fee row. Pinned in Task 1 (`a Transfer without a fee is one row`).

---

### Task 1: Build the CSV text

**Files:**
- Create: `src/rules/export.ts`
- Test: `src/rules/export.test.ts`

**Interfaces:**
- Consumes: `EntryRow` from `src/db/entries.ts` (type-only import).
- Produces: `entriesToCsv(entries: readonly EntryRow[], feesName: string): string`. Rows are joined with `\r\n` (RFC 4180), and there is no trailing line break.

- [ ] **Step 1: Write the failing tests** in `src/rules/export.test.ts`, with a small `row(overrides: Partial<EntryRow>): EntryRow` helper whose defaults are an Expense of 8500 centavos on `2026-12-06`, Account `Cash`, Category `Food`, note `null`.

```ts
const HEADER = 'Date,Type,Amount,Category,Account,To account,Note';

test('header only when there are no Entries', () => {
  expect(entriesToCsv([], 'Fees')).toBe(HEADER);
});

test('one row per Expense and Income, in the order given', () => {
  expect(entriesToCsv([
    row({ note: 'ulam' }),
    row({ kind: 'income', amount: 1500000, date: '2026-12-05', categoryName: 'Salary', accountName: 'BPI' }),
  ], 'Fees')).toBe([HEADER, '2026-12-06,Expense,85.00,Food,Cash,,ulam', '2026-12-05,Income,15000.00,Salary,BPI,,'].join('\r\n'));
});

test('a Transfer with a fee is followed by an Expense row under Fees', () => {
  const transfer = row({ kind: 'transfer', amount: 200000, fee: 1500, categoryName: null, accountName: 'BPI', toAccountName: 'GCash' });
  expect(entriesToCsv([transfer], 'Fees')).toBe([HEADER,
    '2026-12-06,Transfer,2000.00,,BPI,GCash,',
    '2026-12-06,Expense,15.00,Fees,BPI,,Fee on transfer to GCash'].join('\r\n'));
});

test('a Transfer without a fee is one row', () => {
  const transfer = row({ kind: 'transfer', amount: 200000, fee: null, categoryName: null, accountName: 'BPI', toAccountName: 'GCash' });
  expect(entriesToCsv([transfer], 'Fees').split('\r\n')).toHaveLength(2);
});

test('writes pesos with two decimals', () => {
  const amounts = (a: number) => entriesToCsv([row({ amount: a })], 'Fees').split('\r\n')[1].split(',')[2];
  expect(amounts(115)).toBe('1.15');
  expect(amounts(4050)).toBe('40.50');
  expect(amounts(1)).toBe('0.01');
  expect(amounts(100000000000)).toBe('1000000000.00');
});

test('quotes fields with a comma, a double quote or a line break', () => {
  const csv = entriesToCsv([row({ note: 'ulam, kanin', categoryName: 'Food "out"', accountName: 'Wallet\nold' })], 'Fees');
  expect(csv.split('\r\n')[1]).toBe('2026-12-06,Expense,85.00,"Food ""out""","Wallet\nold",,"ulam, kanin"');
});
```

- [ ] **Step 2: Run them and check they fail**

Run: `npx jest src/rules/export.test.ts`
Expected: FAIL, because `./export` can't be found.

- [ ] **Step 3: Implement `entriesToCsv` in `src/rules/export.ts`**

Write the pesos from whole numbers (`Math.floor(c / 100)` and `c % 100` padded to 2 digits), never from `c / 100`. A field gets quoted only when it contains `,`, `"`, `\r` or `\n`. Add a one-line doc comment saying why fees get their own row: so a Sheets pivot by Category matches Where it went.

- [ ] **Step 4: Run them and check they pass**

Run: `npx jest src/rules/export.test.ts`
Expected: PASS, 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/rules/export.ts src/rules/export.test.ts
git commit -m "Export: turn Entries into CSV text"
```

### Task 2: Export card on the Backup screen

**Files:**
- Create: `src/db/export.ts`
- Modify: `src/app/settings/backup.tsx` (new card after "Back up now"; screen title)
- Modify: `src/app/settings/index.tsx:15` (Settings row)
- Modify: `CLAUDE.md` (Build phases: export is built, with the spec path; Next becomes the development build, then bill reminders.)

**Interfaces:**
- Consumes: `entriesToCsv` from Task 1; `listEntries(db, { start, end })` from `src/db/entries.ts`; `today()` from `src/rules/dates`.
- Produces: `writeExport(db: SQLiteDatabase): Promise<File>` in `src/db/export.ts`.

- [ ] **Step 1: Implement `writeExport`.** Load all Entries with `listEntries(db, { start: '0000-01-01', end: '9999-12-31' })` and the Fees name with `SELECT name FROM categories WHERE built_in = 1`. Write `entriesToCsv(...)` into `new File(Paths.cache, \`kepler-entries-${today(new Date())}.csv\`)` (create with `overwrite: true`, then `write`), the same way `writeBackup` does. Don't touch settings.

- [ ] **Step 2: Add the card in `backup.tsx`.** Put it after the "Back up now" card, with label `Export to CSV` and body `All your Entries in a spreadsheet file. Open it in Google Sheets to see where your money went.` It has two Pills, both going through the existing `run` helper:
  - `Save to phone` (`arrow`). Pick the folder first, exactly like `saveToPhone` (a cancel returns quietly). Then `writeExport`, then `folder.createFile(file.name, 'text/csv').write(await file.text())`. Message: `Saved ${file.name}.`
  - `Share to Drive, Messenger…` (`variant="outline"`). Run `writeExport`, then `shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Send your Kepler export' })`.

  Change the header title to `Backup & export`.

- [ ] **Step 3: Rename the Settings row** in `src/app/settings/index.tsx` to title `Backup & export`, hint `Save a copy of your data, bring one back, or export to CSV`.

- [ ] **Step 4: Update `CLAUDE.md` Build phases** as listed under Files.

- [ ] **Step 5: Verify**

Run: `npx expo lint && npx tsc --noEmit && npm test`
Expected: no lint errors, no type errors, all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/db/export.ts src/app/settings/backup.tsx src/app/settings/index.tsx CLAUDE.md
git commit -m "Export to CSV on the Backup & export screen"
```

- [ ] **Step 7: Phone check (the user does this).** In Expo Go: Settings → Backup & export → Share → Google Drive, then open the file in Sheets. Check that the columns line up, that a note with a comma stays in one cell, and that a transfer fee shows under Fees. Then try Save to phone and cancel the folder picker: no message should appear.
