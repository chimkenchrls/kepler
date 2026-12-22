# Daily number

Decided with the user on 2026-11-30. First feature of Phase 3 ("Kepler features"). The wallet count and payday mode get their own designs later.

## Why

Kepler exists to answer "how much can I spend today?". Today the app only answers "am I within this month's budget?".

The user is a student. They get a **monthly allowance from their brother**. The day it arrives **varies**, and they **try to make it last** until the next one. So the useful question is "will the money I have get me to the next allowance?", turned into one amount for today.

The user also asked for an option for whether the user has a job, so the same feature works for someone paid a salary.

## Goals

- **Home's main number is today's number:** how much is left to spend today, so the money you have lasts until the next allowance (or salary).
- **It stays right with no upkeep.** Editing or deleting any Entry corrects it. Nothing is stored that can go stale.
- **It's honest when it can't know.** When the allowance is late, it stops dividing and says so.

## Non-goals

- **Payday mode:** splitting income into bills, savings and padala before dividing, and semi-monthly salary schedules. That's a later Phase 3 design.
- **Wallet count:** a later Phase 3 design.
- **Notifications or reminders.**
- **Learning the allowance day from history.** The next allowance is always guessed as one month after the last.
- **Charts of past daily numbers.**

## Anti-goals (failures even if it "works")

- **A number that jumps after every purchase.** Today's number is fixed for the day; purchases count down against it.
- **A late allowance shown as "spend it all".** When the guessed date has passed, there is no division.
- **Slower logging.** ₱40 Transport from Quick log is still 4 taps.
- **Savings the user set aside counted as spendable.** Each Account can be left out.

## Decisions (made with the user)

- **Money in:** a cycle starts when an Income in the **cycle Category** is logged. For the user that's a new **Allowance** Category. A setting, "Money comes in as: Allowance / Salary", says which kind it is. Both mean monthly for now.
- **The allowance arrives all at once** (the user confirmed it's never sent in parts). So the latest cycle Income always starts the cycle; there's no merging of nearby payments.
- **Next date:** the next allowance is guessed as the last one's date **plus one calendar month**. The day is clamped to the month's length: 31 Jan → 28 Feb (29 Feb in a leap year).
- **Due, then late:** on the guessed date with no new allowance logged, Kepler stops dividing, shows the money the user has and says the allowance is due today. From the day after, it says the allowance is late. *(Changed with the user on 2026-12-01: "late" on the due day itself read as wrong.)*
- **The formula:** money in counted Accounts ÷ days left until the next allowance, counting today.
- **Today's number is fixed for the day.** It's worked out from the money at the start of today. Today's spending counts down against it ("₱220 left of ₱320 today"). Going over shows "₱80 over today" in red, and tomorrow's number shrinks on its own.
- **Income that isn't the allowance** (a gift, a refund) raises tomorrow's number, not today's, and doesn't start a cycle.
- **A day rolls over at midnight,** as Entry dates already do (ADR 0001).
- **Home:** today's number replaces the Monthly budget as the hero tile's main figure. The Monthly budget moves to one line under it.

## Approaches considered

1. **Work it out from Entries on every load (chosen).** Only two settings and one Account flag are stored. It's always consistent with edits, deletes and Restores, and Backups need nothing new. The maths is one pure function, tested first.
2. **Store a daily snapshot.** Rejected: the app isn't running at midnight, so snapshots go missing. Editing a past Entry would also leave a stored number wrong.
3. **Divide the Monthly budget instead of the money.** Rejected: it answers "within budget?", not "will it last?". It also misaligns when the allowance arrives mid-month.

## The rule (`src/rules/daily.ts`, test-first)

A pure function. Inputs:
- today's date;
- the counted Accounts' Current balances;
- today's Entries (with their kinds, amounts, fees, Accounts and Categories);
- the date of the last cycle-Category Income on or before today, or else the fallback date;
- which Accounts count.

Definitions:
- **Pool:** the Accounts whose "Counts toward today" flag is on.
- **Last allowance:** the date of the latest Income Entry in the cycle Category dated on or before today, **into any Account**, counted or not: the arrival is what starts a cycle. If none exists, use the `allowance_since` setting. If that's missing too, or `cycle_category` points at a Category that no longer exists, the result is `setup`.
- **Next allowance:** last + 1 calendar month, clamped.
- **Days left:** next − today, in whole days. When today = next, the result is `due`; when today > next, `late`.
- **Start of today:** the pool's balance at the end of yesterday. **On the day a cycle starts** (last allowance = today), add every inflow into the pool dated today: the allowance itself if it went into a counted Account, and Transfers into the pool. So "allowance to the bank, then moved to GCash" counts on the day. *(Builder's call, confirmed in review.)*
  - The end-of-yesterday balance is the pool's Current balance minus the net effect of today's Entries on the pool.
- **Today's number:** start of today ÷ days left, **rounded down to whole pesos**.
- **Spent today:** today's Expenses paid from the pool, plus Transfer fees paid from the pool, plus Transfers out of the pool into Accounts outside it.
  - Inflows during the day (other Income, or Transfers into the pool) don't change today, except on allowance day (above). They show up in tomorrow's number.
- **Left today:** today's number − spent today. Below 0 means over.

Results:

| State | When | Shows |
|---|---|---|
| `ok` | normal | `{ today, spent, left, daysLeft, next }` |
| `due` | today = next allowance | `{ money: pool balance now, next }` (no division) |
| `late` | today > next allowance | `{ money: pool balance now, next }` (no division) |
| `empty` | start of today ≤ 0 | `{ money, daysLeft }` ("Nothing left to split into days until your allowance") |
| `setup` | no allowance logged and no `allowance_since` | a prompt |
| `noPool` | no Account counts | a prompt to pick Accounts |

Tests cover:
- the month clamp (31 Jan, leap year);
- an allowance logged today starting a new cycle;
- Income that isn't the allowance waiting until tomorrow;
- a Transfer to an uncounted Account counting as spent;
- a Transfer between two counted Accounts not counting (its fee does);
- an allowance into an uncounted Account, moved into the pool the same day, counting today;
- a second allowance Income restarting the cycle from its own date (intended: it's never sent in parts);
- a dangling `cycle_category` giving `setup`;
- the late, empty, setup and noPool states;
- rounding.

## Data (migration 3, with a test like migration 2's)

- `accounts.in_daily INTEGER NOT NULL DEFAULT 1 CHECK (in_daily IN (0, 1))`. Every existing Account counts until the user turns it off.
- **An Income Category "Allowance"** with icon `family`, added at the end of the Income list. Skip it if an Income Category with that exact name already exists.
- **Settings keys:**
  - `cycle_kind`: `allowance` or `salary`. It drives the wording (`DAYS TO ALLOWANCE` / `DAYS TO SALARY`). Migration 3 sets `allowance`.
  - `cycle_category`: the id of the Income Category that starts a cycle. Migration 3 sets it to the Allowance Category, whether it was inserted or already existed. Choosing Salary on the settings screen points it at the active Income Category named "Salary"; if none exists, the screen asks the user to pick an Income Category from the list instead. Categories can be renamed freely because the setting stores the id. *(Builder's call.)*
  - `allowance_since`: a `YYYY-MM-DD` fallback, used only while no cycle Income exists.
- Old Backups upgrade through migration 3 on Restore, as before.

## Screens

- **Home hero** (replaces the "left this month" hero):

  ```
  01 / TODAY                    9 DAYS TO ALLOWANCE
  ₱220
  left of ₱320 today
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━░░░░░░░░░
  MONTH  ₱11,580 / ₱20,000                    58%
  ```

  - The Tag reads `N DAYS TO ALLOWANCE` (`1 DAY…`) or `N DAYS TO SALARY` when the setting is Salary.
  - The track shows spent ÷ today's number, red when over.
  - When over: the big amount is red `₱80 over today`.
  - The month line shows the Monthly budget's spent / budget and % used, or `No monthly budget` with a chevron icon when none is set.
  - Tapping the hero opens Budget, as before.
  - **States:**
    - `due`: Tag `ALLOWANCE DUE TODAY` (not red), big amount = the money you have, then "in your counted Accounts" and "Your allowance is due today. Log it when it comes to get today's amount."
    - `late`: Tag `ALLOWANCE LATE` (not red: red is only for over and negative), big amount = the money you have, then "in your counted Accounts" and "Your allowance is late. Log it when it comes to get today's amount."
    - `empty`: the money you have (2026-12-08; it was always ₱0, which was wrong when money came in today), then "in your counted Accounts" and "Nothing left to split into days until your allowance.", or that it counts from tomorrow when there is some.
    - Why the extra line (2026-12-04): without it, the big number under TODAY read as money to spend today.
    - `setup`: the text "When did your last allowance come?" with a chevron icon. It opens the setup.
    - `noPool`: the text "Pick which Accounts count" with a chevron icon. It opens Accounts.
- **More → Today's number** (a new screen, in the house style):
  - **Money comes in as:** Allowance / Salary. Chips that set `cycle_kind` and `cycle_category` (see Data).
  - **Which Income starts a new cycle:** the active Income Categories as chips, preselected from `cycle_category`, for users who renamed or replaced the default.
  - **Last allowance came on:**
    - While no cycle Income exists, a date picker that sets `allowance_since`.
    - Once one exists, it shows that Entry's date, read-only, with "from your logged Allowance". *(Builder's call.)*
  - A short line explaining the formula.
- **Account form:** a "Counts toward today's number" switch (`in_daily`). The Accounts list marks Accounts that don't count.

## Left to the builder

- The order in which the states take priority, and whether the hero refreshes at midnight while the app stays open.
- Archived Accounts never count, whatever their flag.

- Exact copy and spacing, within the house style.
- Whether `setup` also offers "Log my allowance now" (opening the entry form preset to Income · Allowance).
- How the switch looks (a Chip pair, or React Native's `Switch` themed).

## Suggested tickets (in order)

1. **Daily number rule:** `src/rules/daily.ts` and its tests (pure, no UI).
2. **Data:** migration 3 with its test, the db functions, the settings keys, and the Account form switch.
3. **Today's number settings screen:** in More.
4. **Home hero:** today's number with all its states, and the month line.

**2026-12-07:** the next allowance is now guessed from how often it comes (`cycle_every`: weekly, twice a month, monthly), not always one month after the last.

**2026-12-22:** paydays can be chosen (`paydays`: "15,30", "10,25", "5,20", or one day for monthly; empty = same as last time). The next one is the first chosen payday more than 5 days after pay last came; a day the month doesn't have means its last day. Without chosen days, monthly pay on February's last day now counts as the 30th.
