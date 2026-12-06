# Where it went: monthly spending by Category (Phase 4, charts)

Decided with the user on 2026-12-06. The first Phase 4 project; bill reminders, goals and export come later, one at a time. Mockups: `.superpowers/brainstorm/48906-1796557164/content/where-it-lives.html` (option B chosen; local, git-ignored).

## Why

The user wants to answer **"what ate my money this month?"**, partway through a month or at its end. The Budget tab only shows Categories that have a limit, plus "Everything else", so spending on Categories without a limit (Load, Shopping…) is invisible. A Category total alone often isn't enough ("Food ₱6,200": groceries or twenty Grab orders?), so the user also wants to **tap a Category and see the Entries behind it**.

## Goals

- A **Where it went** screen for one month: the total spent, then every Category spent on, biggest first, each with its amount, its share of the month and a bar.
- **Tap a Category** to see that month's Entries in it.
- **Any month**, through a month switcher.
- Found from a **one-line summary on the Budget tab**. *(User's pick: option B.)*

## Non-goals

- Trends across months, last month side by side, weekly or yearly views. *(The user's question is about one month. The screen has room for these later.)*
- Income charts. This is about where money went.
- Filtering the Entries tab itself.
- Any change to how the Budget tab counts spending.
- A chart library or a pie/donut chart.

## Anti-goals

- **This screen and the Budget tab disagree** on what a month or a Category spent. They must use the same rules.
- A Category list that drops spending: the shares must add up to the month's total.

## Constraints

- Expo Go, Expo Router (routes in `src/app/`), the monochrome theme in Dark and Light, `useAmounts()` for Hide balances.
- Amounts are centavos in the database and in the logic; formatting happens on screen.

## Approaches

1. **Group the month's Entries in a pure function that reuses Budget's rules (chosen).** Load with `listEntries(db, monthRange(month))`, group with the same counting as `spentIn`/`spentOn` in `src/rules/budget.ts`: Expenses by their Category; Transfer Fees under the built-in Fees Category; Income and Transfer amounts not counted. Testable without a phone, and agrees with Budget by construction.
2. Group in SQL. Faster on huge data, but the fee rule would be written a second time and could drift from Budget's. Not needed at one person's volume.
3. A chart library (e.g. Victory, Skia). Adds a dependency for what are sorted bars, and its look would fight the design. Bars are plain Views like `ProgressTrack`.

## The design

### Counting (one pure function in `src/rules/`)

- Input: one month's `EntryRow`s and the Fees Category (id, name, icon).
- Output: the month's total spent, and one line per Category with spending above zero: id, name, icon, amount, share. Sorted biggest first; ties keep a stable order (by name).
- The total equals `spentIn(entries)`. Each line's amount equals `spentOn(entries, id, feesId)`.
- Share is the line's amount ÷ the total. Shown rounded to whole percent; the bars use the exact fraction. Rounded percentages may not add to exactly 100; that's acceptable.
- Archived Categories still appear if they have spending that month (`listEntries` already returns archived names).
- "Untracked" is a normal Category and shows like any other.

### Where it went screen (new route)

- Opens over the tabs like Settings and Orbi (its own Stack screen, header with Back), with the month switcher in the header like Budget and Entries. Opens on the month the Budget tab was showing.
- Top: the month's total spent ("₱16,200 spent").
- Then every line: Category icon and name, amount and share ("₱6,200 · 38%"), a bar whose length is the line's amount relative to the **biggest** line (the biggest is full width), and a chevron. The whole row is one button.
- A month with no spending says so in a line ("No spending in December.").
- Refreshes when it regains focus (an Entry edited from the drill-down changes the numbers).

### Category drill-down (new route)

- Title: the Category's name and the month. Under it, the Category's total for the month.
- The month's Entries in that Category, newest first, with the same row component the Entries tab uses (`EntryItem`). Tapping an Entry opens it for editing as today (`/entry`).
- For the Fees Category: the month's Transfers that had a fee, plus any Expenses filed under Fees. A Transfer row shows its **fee as the row's main amount**, not the amount moved, so the rows add up to the header. This needs an optional prop on `EntryItem` (e.g. the amount to show); the Entries tab passes nothing and looks exactly as today. *(Claude's call.)*
- Refreshes on focus; if the last Entry is deleted or moved, it shows an empty line rather than an error.

### Budget tab

- One tile: label "Where it went", and the top three lines as "Food 38% · Transport 18% · Shopping 15%" (fewer if fewer), with a chevron. Tapping it opens Where it went on the Budget tab's month.
- It shows whenever the month has spending, **with or without a Monthly budget**, since it is the only way in: under the Monthly budget hero when there is one; under the "Set a monthly budget" form (current month, no budget); under the "No Monthly budget in …" line (past month, no budget). *(Claude's call.)*
- Hidden for a month with no spending.

### Hide balances

- Peso amounts use `useAmounts()` and show as ₱•••• when Hide balances is on. Shares and bars stay visible: they show how money splits, not how much there is.

### Accessibility

- Each row reads as one sentence ("Food, ₱6,200, 38 percent of spending. Shows its entries."); the bar is decorative.

## Left to the builder

- Route names and files (e.g. `src/app/spending/index.tsx` and `src/app/spending/[categoryId].tsx`, passing `month` as a param).
- How the drill-down filters: in memory from `listEntries`, or a small query. Either must match the counting rule above.
- Exact spacing and type styles, matching the Budget tab.
- Glossary entry if a new term is needed (probably none: "Where it went" is a screen, not a domain term).
- Tests: rules tests for the counting (Expenses, Transfer Fees under Fees, Income and Transfer amounts ignored, archived Categories, zero-spend Categories dropped, ties, total equals `spentIn`, each line equals `spentOn`) and for the drill-down filter, including Fees.
