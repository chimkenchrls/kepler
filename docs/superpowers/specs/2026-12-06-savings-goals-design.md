# Savings goals (Phase 4)

Decided with the user on 2026-12-06. The second Phase 4 project, after Where it went. The user asked Claude to decide the approach and approved the proposal as written.

## Why

The user wants to save toward things ("Laptop, ₱30,000, by June") and **see progress**. When payday mode was dropped (vision.md, 2026-12-05) the user judged that setting money aside doesn't need a budgeting step on top of today's number, so a goal is a progress view, not an earmark that changes today's number.

## Goals

- Make a goal: a **name**, a **target amount**, an optional **target date**, and **one or more Accounts** where its money sits.
- A goal's **saved amount is the sum of its Accounts' current balances**. Saving is logging a Transfer into that Account, which Add and Orbi already do.
- See every goal with a bar, "₱12,000 of ₱30,000 · 40%", and with a date "₱3,000 a month to reach it by June".
- Edit or delete a goal.

## Non-goals

- Money set aside inside an Account the user also spends from (earmarks). *(Would have to lower today's number to be honest, which is the dropped payday mode.)*
- Counting only Transfers made since the goal started.
- Orbi knowing about goals, goal reminders or notifications, a history chart of a goal, interest.
- Changing how today's number works. Accounts keep their own "count in today's number" switch.

## Anti-goals

- **Money counted twice**: one Account in two goals.
- **Deleting a goal touches Accounts or Entries.** It removes only the goal.
- A goal's saved amount that differs from the Accounts tab's balances.

## Constraints

- Data in the phone's SQLite database, added with a new migration (`src/db/migrations.ts`); amounts in centavos.
- Backups copy the whole database, so goals are in Backups automatically, and restoring an older Backup migrates it (adds the empty goal tables). Goals change the "changed since your last Backup" check too (see below).
- Expo Go, Expo Router, the monochrome theme in Dark and Light, `useAmounts()` for Hide balances.

## Approaches

1. **Progress = the balance of the goal's Accounts (chosen).** Nothing new to log; can't drift from real money; works with the existing "count in today's number" switch.
2. Earmarks inside a spending Account. Ruled out: needs today's number to subtract them (dropped payday mode) and a new kind of record.
3. Count Transfers into an Account since the goal began. Ruled out: breaks when money also moves out, and is harder to trust than a balance.

## The design

### Data

- `goals`: id, name, target (centavos, above 0), target date (YYYY-MM-DD or null), position, created and updated times.
- `goal_accounts`: goal id and Account id. **An Account belongs to at most one goal** (unique on the Account). Deleting a goal deletes its links; deleting an Account (only possible when no Entry uses it) deletes its link. The Account's delete flow doesn't change. *(Claude's call.)*
- A goal left with **no Accounts** (its only Account was deleted) stays: its tile says "Pick an Account for this goal" instead of progress, and opens the form. *(Claude's call.)*
- The Backup status check that compares `updated_at` across tables (`src/db/backup.ts`, `getBackupStatus`) includes `goals`.

### Progress (pure functions in `src/rules/`)

- Saved = sum of `currentBalance` of the goal's Accounts (the same function the Accounts tab uses). A negative sum counts as 0 for the bar and the percent.
- Percent = saved ÷ target, whole percent, capped at 100% for the bar; the text shows the real saved amount.
- **Reached** when saved ≥ target: the goal says so ("Reached! ₱31,200 saved").
- **Per month** (only with a target date, not reached): what's left ÷ the months left, rounded up to the peso so following it reaches the target on time; at least one month. *(The exact month count is the builder's call within that rule.)* A target date in the past says "Target date passed" instead.
- An Account can only be archived at ₱0, so an archived Account adds nothing, but it stays linked to its goal (and can be unarchived later).

### Accounts tab

- A **Goals** section at the top, above the Accounts list.
- Each goal is one tile: name, "₱12,000 of ₱30,000 · 40%", a bar (like Budget's), and the per-month line, "Reached!" or "Target date passed" when they apply. Tapping it opens the goal form.
- An **Add goal** button. With no goals, the section is just that button with a one-line hint ("Save toward something: pick the Account its money sits in.").

### Goal form (new route, like the Account form `src/app/accounts/edit.tsx`)

- Name, target amount (₱), target date (optional, the date picker the Add form uses), and the Accounts: a chip per active Account, plus any archived Account already linked to this goal (marked archived, still selected, so saving keeps the link unless the user deselects it); an Account already in another goal is shown disabled with that goal's name. *(Claude's call.)*
- At least one Account and a target above ₱0 are required; a name is required. Errors in a line like other forms.
- When an Account picked has "count in today's number" on, a note under the chips: "This Account counts in today's number, so its savings look spendable. You can switch that off in the Account." The form doesn't change the Account. *(Suggest, don't force.)*
- Editing: the same form, plus **Delete goal** with a confirm ("Your Accounts and Entries stay as they are.").

### Hide balances

- Amounts show as ₱•••• through `useAmounts()`, including the per-month amount. **Bars and percentages stay visible**, as on the Budget tab and Where it went: they show progress, not how much money there is. "Reached!" and "Target date passed" stay too. *(Claude's call.)*

### Accessibility

- Each goal tile reads as one sentence ("Laptop, ₱12,000 of ₱30,000, 40 percent. ₱3,000 a month to reach it by June. Edit goal.").

## Left to the builder

- Route names (e.g. `src/app/goals/edit.tsx` with an optional `id`).
- The month count for the per-month line, within the rule above.
- Whether goals can be reordered (not required; order by position, i.e. creation).
- Glossary entry for **Goal**.
- Tests: migration test (tables, unique Account, cascades); rules tests for saved, percent, reached, per month (rounding, at least one month, past date, negative balances); the form's validation as a pure function.

## Change after the phone test (2026-12-06): the simple version

The user found that any Account could be picked, so a goal on an Account already holding its target said Reached! the moment it was made. A first fix (savings Accounts only, plus a "count what's already there?" question per Account) worked but was confusing, and the user chose a simpler version. **This replaces the earlier parts of this document where they differ:**

- **One Account per goal**, picked with single-choice chips. (The database can still hold several links per goal; the app only makes one.)
- **Only savings Accounts can be picked**: Accounts left out of today's number. A spending Account shows disabled as "{name} · for spending"; the Account already in the goal stays pickable so editing never drops it. A hint says how to set an Account aside for saving.
- **A goal always starts from ₱0.** When an Account is picked, its balance at that moment is stored as the goal's starting point (`goal_accounts.baseline`, migration 6), and the goal counts balance minus starting point. No question is asked. Changing a goal to another Account starts that Account from its balance then; keeping the same Account keeps its start. Goals made before migration 6 count everything (starting point 0). Money moved out below the start shows as 0 on the bar.
