# Wallet count

> **Changed 2026-12-02: the Count screen was removed.** The user found it confusing and chose to fix gaps by hand: look at the Account's balance, count, and log the difference with Add → **Untracked**. Only the data part below shipped (migration 4: the two Untracked Categories and their settings). The rule, the Count screen and its entry points were built, then removed. The rest of this doc is kept as the record of what was designed.

Decided with the user on 2026-12-01. Second feature of Phase 3 ("Kepler features"), after the daily number.

## Why

The user forgets to log small cash buys like pamasahe. Kepler then thinks there's more cash than there is, so the Cash balance is too high and **today's number is too generous** every day until it's fixed. Today the only fix is remembering and logging each missed buy, which is the step that already failed.

The wallet count lets the user enter the real amount and fixes the gap with one tap, without rebuilding each buy.

## Goals

- Count an Account's real money, see the gap, and fix it in **one tap** after typing the amount.
- After the fix, the Account's Current balance equals what was counted, and today's number and the Monthly budget see the money.

## Non-goals

- **Quick log from outside the app** (notification text box, home-screen widget). It needs a development build; it's in `docs/vision.md` open questions.
- **A nightly reminder.** Reminders are Phase 4.
- **A history of counts** ("last counted 3 days ago").
- **Splitting the gap across Categories.**

## Anti-goals

- **Rewriting the past.** The count never changes a starting balance or an old Entry.
- **Showing the gap without fixing it.** A gap that's only shown leaves the balance and today's number wrong.
- **Slower logging.** ₱40 Transport from Quick log stays 4 taps.

## Decisions (made with the user)

- **Counted less than Kepler thinks:** one Expense in a new **Untracked** Expense Category.
- **Counted more:** one Income in a new **Untracked** Income Category (usually forgotten change, a refund, a friend paying back).
- **Before saving,** the user can switch the Category to a real one if they remember (for example Transport).

## Approaches considered

1. **Ordinary Entries (chosen).** The fix is a normal Entry saved with `addEntry`. Nothing new is stored, it shows in Entries and can be edited or deleted, and today's number, the budget and Backups need no changes. Cost: no record of the counts themselves.
2. **Entries plus a counts table.** It gives "last counted" and a count log, but it's a second copy of the same facts that goes wrong when the Entry is edited, and Backups must carry it. Rejected for now.
3. **Reset the starting balance.** Rejected: it rewrites history, and the budget and today's number never see the spending.

## Data (migration 4, with a test like migration 3's)

- **An Expense Category "Untracked"** and **an Income Category "Untracked"**, icon `wallet`, each at the end of its list. Skip each one if a Category of that type with that exact name already exists.
- **Settings keys** `untracked_expense` and `untracked_income`: the ids of those Categories (inserted or already there), so renaming them keeps working. Same pattern as `cycle_category`.

## The rule (`src/rules/count.ts`, test-first)

`countGap(expected, counted)`, both in centavos:
- `counted < expected` → `{ kind: 'expense', amount: expected - counted }`
- `counted > expected` → `{ kind: 'income', amount: counted - expected }`
- equal → `{ kind: 'none' }`

The counted amount is parsed with `parseAmount(text, { allowZero: true })`: an empty wallet is a real count. Negative amounts are refused.

## Screens

- **Count screen** (`src/app/count.tsx`, route `/count?accountId=`), in the house style:

  ```
  COUNT · CASH
  Kepler thinks   ₱1,240
  You counted     [ ₱1,050 ]
  ────────────────────────
  ₱190 untracked
  Category: [Untracked] Transport  Food  …
                           [ Log ₱190 ]
  ```

  - An Account picker (chips of the active Accounts), preset from `accountId`, else the first active Cash Account, else the first active Account.
  - "Kepler thinks" is the Account's Current balance.
  - As the user types, the gap line updates: `₱190 untracked` (spent), `₱60 more than expected` (came in), or `Matches. Nothing to log.`
  - Category chips: the active Categories of the gap's type, preselected to the Untracked one from settings.
  - The button logs the Entry (`addEntry`): the gap's kind and amount, the chosen Account and Category, **dated today**, note `Wallet count: counted ₱1,050`. Then it goes back.
  - When it matches, the button is "Done" and saves nothing.
- **Entry points:**
  - **Home:** a way to start a count from the Accounts tile, presetting Cash. At most 2 taps from Home to the Count screen.
  - **Account form:** "Count this Account", presetting that Account.

## Left to the builder

- What happens when the Untracked setting points at a missing or archived Category: no chip preselected, and the user picks one.
- Exact copy, spacing, and where on the Accounts tile the Count action sits (it must stay tappable apart from the tile's own "open Accounts").
- Archived Accounts can't be counted (they're always ₱0).

## Suggested tickets (in order)

1. **Count rule:** `src/rules/count.ts` and its tests.
2. **Data:** migration 4 with its test, and the two settings keys.
3. **Count screen** with both entry points.
