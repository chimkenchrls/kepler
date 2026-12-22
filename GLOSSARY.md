# Kepler

A personal budget tracker for one person in the Philippines whose money sits in cash, e-wallets and bank accounts, and who wants to know how much they can spend today.

## Language

### Money places

**Account**:
A named place where the user's money sits, of one kind: Cash, GCash, Maya or Bank. The user can have several of each kind.
_Avoid_: Wallet (reserved for the physical cash wallet), user account, profile

**Spending Account / Savings Account**:
Every Account is for Spending or for Savings. Safe to spend counts only Spending Accounts; a goal uses one Savings Account. (In the code: `in_daily` 1 or 0.)
_Avoid_: Counted Account

**Starting balance**:
The amount in an Account when the user first added it to Kepler. It is not Income.
_Avoid_: Opening income, initial deposit

**Current balance**:
What an Account holds now: its Starting balance plus everything that has flowed in, minus everything that has flowed out. It can be negative, which hints at a missing entry.
_Avoid_: Saved balance

### Spending today

**Safe to spend**:
How much the user can spend today and still have money until the next allowance or salary: the money in Spending Accounts divided by the days left. (In the code: `daily`.)
_Avoid_: Today's number, daily number, daily budget

**Payday**:
A day of the month the user picks as when their allowance or salary is due, such as the 15th and 30th. Pay may really come a few days early or late.
_Avoid_: Pay date, cutoff

### Entries

**Entry**:
Anything the user logs: an Expense, an Income or a Transfer.
_Avoid_: Record, item, log

**Transaction**:
An Expense or an Income: money crossing the boundary of the user's Accounts. A Transfer is not a Transaction.
_Avoid_: Using it for Transfers

**Expense**:
A Transaction where money leaves one Account for good, such as pamasahe, ulam or padala sent to family.
_Avoid_: Spending entry, debit

**Income**:
A Transaction where money arrives in one Account from outside, such as salary or a gift.
_Avoid_: Earning, credit, deposit

**Transfer**:
Money moved between two of the user's own Accounts, such as a bank-to-GCash cash-in or an ATM withdrawal. It is neither an Expense nor an Income.
_Avoid_: Expense-and-income pair, cash-in (one kind of Transfer, not the general term)

**Fee**:
The optional charge on a Transfer, such as a ₱15 cash-in fee. It leaves the source Account and counts as spending under the Fees Category.
_Avoid_: Charge, service fee

**Padala**:
Money sent to family. Logged as an Expense, never a Transfer, because it leaves the user's Accounts.

### Categories

**Category**:
A label that says what a Transaction was for. Expense Categories and Income Categories are separate lists, one level deep, and the user can rename, add and reorder them.
_Avoid_: Tag, subcategory, type

**Fees Category**:
The built-in Expense Category that Transfer Fees count under. It cannot be archived or deleted.

**Refund**:
Money returned for an Expense. It is not its own kind of Entry: it is either a change to the original Expense, or an Income under the Refund Category when the Expense was in a past month.

### Budget

**Monthly budget**:
The most the user means to spend on Expenses in one calendar month. It repeats every month until changed, and Income never raises it.
_Avoid_: Allowance, spending plan, pay-cycle budget

**Category limit**:
An optional cap on one Expense Category within the Monthly budget. All Category limits together never exceed the Monthly budget.
_Avoid_: Category budget, envelope, sub-budget

**Everything else**:
The part of the Monthly budget left after all Category limits, shared by every Expense Category that has no limit.
_Avoid_: Other (that is a Category), unassigned, remainder

**Over budget**:
Spending past the Monthly budget or a Category limit. Kepler warns but never blocks the Expense, and nothing carries into the next month.
_Avoid_: Overdraft, deficit, rollover

### Lifecycle

**Archived**:
The state of an Account or Category the user no longer uses but which still has Entries. It is hidden when logging something new, and its past Entries keep it. The user can unarchive it to use it again.
_Avoid_: Deleted, hidden, inactive

### Streak

**Streak**:
How many days in a row count, up to today. A day counts when it has an Entry dated that day or the user said they spent nothing. A missed day starts it again from 0, and prizes already won stay.
_Avoid_: Chain, combo, score

**No-spend day**:
A day the user marks with "I spent nothing today", so it counts toward the Streak without an Entry.
_Avoid_: Empty day, skipped day, free day

**Planet**:
A real Kepler-found world the user discovers for every 7 days of Streak, in a fixed order. It is added to their Streak screen and stays.
_Avoid_: Badge, trophy, achievement

**Outfit**:
Something Orbi wears, won at 3, 7, 14, 30 and 100 days of Streak. The user can put it on or take it off from the Streak screen.
_Avoid_: Skin, costume, reward

### Reminders

**9 PM reminder**

An optional notification that opens Kepler when tapped. Kepler skips it if the user has already logged an Entry for today or marked today as a No-spend day.

**Quick log**

An optional, silent notification that stays in the notification bar. Tapping it opens the Add screen. It works even when the 9 PM reminder is off.

### Backup

**Backup**:
A single file holding a copy of all of the user's Kepler data, made when they choose to back up and saved wherever they pick.
_Avoid_: Export (the spreadsheet file is a different thing), sync

**Restore**:
Replacing all of the user's Kepler data with the contents of a Backup. Nothing is merged.
_Avoid_: Import, merge

### Orbi

**Orbi**:
The money coach in Kepler: a small planet character the user chats with to ask about their money or to log Entries in plain Taglish. Orbi answers from the user's own numbers and never saves anything without a tap.
_Avoid_: Assistant, bot, AI, Gemini (that is the model behind Orbi)

**Summary**:
The exact figures the app works out and sends with every message to Orbi: Safe to spend, the Monthly budget and spending, Category limits, Account balances, and the Category and Account names. It holds no individual Entries or notes.
_Avoid_: Context, snapshot, report

**Look-up**:
A question Orbi asks the app when the Summary is not enough, such as "what did I spend on food last week?". The app answers from its own data and sends back only the result.
_Avoid_: Query, search, fetch

**Proposal**:
One or more Entries Orbi suggests from what the user said, shown as cards. Nothing is saved until the user taps Save, and a Proposal that breaks the same rules as the Add form says why and can be edited.
_Avoid_: Draft, suggestion, auto-entry

**Goal**:
Something the user saves toward: a name, a target and maybe a date, with one Savings Account. It starts from ₱0 when made; its progress is what has been added to that Account since.
_Avoid_: Envelope, pot, jar

**Scan**:
A photo of a payment screen or receipt the user sends Orbi, which reads it into one line and proposes one Entry. The photo is not kept.
_Avoid_: OCR, upload
