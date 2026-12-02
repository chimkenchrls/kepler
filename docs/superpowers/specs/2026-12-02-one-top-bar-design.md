# One top bar, and the tab bar on More's screens

Decided with the user on 2026-12-02.

## Why

Every screen has a different top bar today. Home has a compact logo row; Entries, Budget and More have a crumb over a big title; More's screens add a back arrow. The bottom tab bar also vanishes on every screen opened from More, because those screens sit on the root stack above the tabs. The user wants every screen to match Home and the bar to stay.

## Goals

- **Every top bar is Home's compact row:** left slot, crumb in Home's brand style, optional right slot. Big titles go.
  - Left: the Kepler logo on the tabs; a back arrow on screens you go back from; the Add form keeps its × close.
  - The crumb is `KEPLER / <SCREEN>`, left-aligned, on one line, cut off with "…" if too long.
  - Right: Home's date; the month switcher on Entries and Budget. The slot stays free elsewhere, for the settings and notification icons planned later.
- **The month switcher shows the month:** `‹ DEC 2026 ›` instead of `‹ 2026 ›`, since the month name was the big title.
- **The tab bar stays on More's screens:** Accounts, Categories, Today's number, Reminders and Backup move inside the More tab.

| Screen | Left | Crumb | Right |
|---|---|---|---|
| Home | logo | `KEPLER` (unchanged) | date |
| Entries | logo | `KEPLER / ENTRIES` | month switcher |
| Budget | logo | `KEPLER / BUDGET` | month switcher |
| More | logo | `KEPLER / MORE` | — |
| Accounts | back | `KEPLER / ACCOUNTS` | — |
| Categories | back | `KEPLER / CATEGORIES` | — |
| Today's number | back | `KEPLER / TODAY'S NUMBER` | — |
| Reminders | back | `KEPLER / REMINDERS` | — |
| Backup | back | `KEPLER / BACKUP` | — |
| Account form | back | `KEPLER / NEW ACCOUNT` or `KEPLER / EDIT ACCOUNT` | — |
| Category form | back | `KEPLER / NEW EXPENSE CATEGORY`, `… / NEW INCOME CATEGORY` or `… / EDIT CATEGORY` | — |
| Add form | × | `KEPLER / NEW ENTRY` or `KEPLER / EDIT ENTRY` | — |

## Non-goals

- The settings and notification icons (planned separately).
- A tab bar on the Add form and the Account/Category forms: they keep hiding it, so it can't cover Save or invite leaving mid-form.

## Approaches (for the tab bar)

1. **A Stack inside the More tab** (picked). The standard Expo Router pattern. Side effect: Home's shortcuts to Accounts, Backup and Today's number switch to the More tab, and Back returns to the More list instead of Home. The user accepted this.
2. **Shared routes in every tab**, so each tab can show those screens in place. More wiring for a small gain.
3. **Drawing the tab bar by hand on root-stack screens.** Duplicates the navigator's job and fights it.

## Design

- Routes: `src/app/(tabs)/more/` gets a Stack `_layout.tsx` (headers hidden, `index` as the screen under anything pushed, including from Home). It holds `index.tsx` (today's `more.tsx`), `accounts.tsx`, `categories.tsx`, `daily.tsx`, `reminder.tsx` and `backup.tsx`. URLs become `/more/accounts` and so on. `accounts/edit` and `categories/edit` stay on the root stack.
- `Screen`'s header drops `title` and the big-title branch. `back: true` puts the back arrow in the left slot.
