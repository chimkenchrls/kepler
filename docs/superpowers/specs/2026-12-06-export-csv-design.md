# Export to CSV

## Why

The user wants to open their Entries in Google Sheets to see where their money went, across months. Where it went already answers the one-month question inside the app. The CSV is for looking across months in a spreadsheet.

## Goals

- One button exports every Entry ever logged into one CSV file.
- A Sheets pivot table of "Amount by Category, Type = Expense" gives the same totals as Where it went.

## Non-goals

- Picking a month or a date range. Sheets filters by date.
- Budgets, goals, settings. Backup covers those.
- Importing a CSV back. Backup and Restore do that job.
- Excel-specific tweaks. Sheets is the target.

## Anti-goals

- Touching the Backup's "Last backup" time. An export is not a Backup.

## The file

`kepler-entries-YYYY-MM-DD.csv`, UTF-8, one header row:

```
Date,Type,Amount,Category,Account,To account,Note
2026-12-06,Expense,85.00,Food,Cash,,ulam
2026-12-05,Income,15000.00,Salary,BPI,,
2026-12-05,Transfer,2000.00,,BPI,GCash,
2026-12-05,Expense,15.00,Fees,BPI,,Fee on transfer to GCash
```

- One row per Entry, newest first. This is the Entries tab order: date, then created_at, both descending.
- Date is `YYYY-MM-DD`, as stored. Type is `Expense`, `Income` or `Transfer`.
- Amount is in pesos with two decimals and no ₱ sign. The database stores centavos.
- A Transfer with a fee is written as two rows: the Transfer row, followed right after by an `Expense` row with the fee amount, Category = the built-in Fees Category's current name, Account = the From Account, and Note = `Fee on transfer to <To account>`. This matches how Where it went counts fees.
- Transfers have an empty Category. Incomes and Expenses have an empty To account.
- Names come from the joined Account and Category, archived ones included.
- Fields follow RFC 4180, the standard CSV rules: a field that contains a comma, a double quote or a line break is wrapped in double quotes, and any double quote inside it is doubled.

## Approaches

1. **Build the CSV on the phone, then save or share it the way Backup does (chosen).** It needs no new libraries (`expo-file-system` and `expo-sharing` are installed), works offline, and needs no login.
2. **Write straight into a Google Sheet through Google's API.** Ruled out: it needs a Google login, and version one has no login.
3. **Have the backend build the file.** Ruled out: Entries live only on the phone, so they would have to be uploaded first, for no gain.

## How it's built

- `src/rules/export.ts`: a pure function, `entriesToCsv(entries, feesName)`, that turns `EntryRow[]` into the CSV text, with unit tests for quoting, the fee row, and pesos formatting.
- The data comes from the existing `listEntries` with an all-time range. There is no new query. The Fees name comes from the built-in Category, as `loadSpending` does.
- Backup screen: a new "Export to CSV" card under "Back up now", with the same two buttons, **Save to phone** (Android folder picker) and **Share to Drive, Messenger…** (`shareAsync`, mime `text/csv`). It reuses the screen's existing `run` helper for the busy state and error message.
- The Settings row and the screen title become "Backup & export".

## Left to the builder

- Card wording, and the success message after saving.
- Whether "Save to phone" shares code with the Backup version or stays a few separate lines.
