# Fixed top bar and alerts

Decided with the user on 2026-12-02. This replaces the per-screen top bar from `2026-12-02-one-top-bar-design.md` (#59). The tab bar on More's screens from #59 stays.

## Why

The user wants the top bar to stay the same on every screen, so it feels like one app. Each screen shows where you are in **its own header**, below the bar. The bar gets a **gear** and a **bell**. The bell shows **alerts**: things Kepler already knows that you should act on.

## Goals

- **Fixed top bar**, identical on every main screen: Kepler logo + `KEPLER` on the left; gear and bell on the right. It stays put while the content scrolls.
- **Screen header** at the top of each screen's content, scrolling with it: an optional back link, the title, and the screen's own controls on the right.
- **Gear** opens the More list for now (`/more`). What it opens for good gets planned later.
- **Bell** opens the alerts in a fixed-size card in the middle of the screen, over a dimmed background (changed 2026-12-03, #62; it was a page, then briefly a bottom panel). A small dot shows on the bell while there's at least one alert.
- **Alerts are live:** each one shows while its condition is true and goes away by itself once it's handled. No inbox, no "mark as read", nothing new stored.

| Alert | Text | Opens | Goes away when |
|---|---|---|---|
| Allowance/salary late (`daily.state === 'late'`) | `Your {kind} is late. Log it when it comes.` | `/entry` | an Income in the cycle Category is logged |
| Today's number not set up (`'setup'`) | `Set when your last {kind} came.` | `/more/daily` | it's set |
| No counted Accounts (`'noPool'`) | `Pick which Accounts count for today's number.` | `/more/accounts` | one is picked |
| A line over its limit (one per `overLines` line) | `{name} is {₱over} over its limit.` | `/budget` | the month ends, or the limit is raised |
| Backup needed (`needsBackupNudge`) | `Back up your changes. Last Backup: {lastBackupLabel}.` | `/more/backup` | a Backup is made |

`{kind}` is `allowance` or `salary`. Order: today's-number alerts, then over-limit lines in `overLines` order, then Backup.

- **Home loses its Backup tile.** The alert replaces it. Home's over-limit tile and today's number stay.

### Screen headers

| Screen | Back link | Title | Right |
|---|---|---|---|
| Home | — | `Today` | date stamp (`WED 2 DEC`) |
| Entries / Budget | — | month name (`December`) | month switcher, back to `‹ 2026 ›` |
| More | — | `More` | — |
| Accounts, Categories, Today's number, Reminders, Backup | `← MORE` | `Accounts`, `Categories`, `Today's number`, `Reminders`, `Backup` | — |

## Non-goals

- What the gear opens for good.
- New alert checks: "nothing logged today" (the 9 PM reminder covers it after the development build) and bills (no such feature).
- Phone (push) notifications for alerts.

## Anti-goals

- A gear or bell on the Add form or the Account/Category forms. They keep #59's compact bar (× or ←, `KEPLER / NEW ENTRY`), so a stray tap can't throw away what you typed.
- A dot that's wrong after you fix something. The dot re-checks each time a screen comes into view.

## Approaches

1. **Live alerts computed from what Kepler already loads** (picked). A pure rule turns today's number, the month's spending and the Backup status into a list. Nothing to store, and nothing can go stale.
2. **Stored alerts with read/unread.** It needs a table, rules for when to add or clear rows, and a migration. That only pays off for events in the past (for example "Backup failed"), and Kepler has none yet.
3. **No Alerts screen, just the dot plus Home's tiles.** Smaller, but the bell would have nothing to open.

## Design

- **`Screen`'s header** becomes either the main variant `{ title; back?: string; right? }` (fixed bar + screen header) or the form variant (#59's compact `{ crumb; back?: boolean; left? }`). The fixed bar is drawn by `Screen`, the same on every main screen, so no layout changes are needed.
- **Alerts card** (#62): React Native's `Modal` (fades in), opened by the bell. It's a centred card, 60% of the screen tall whatever the number of alerts, with the list scrolling inside it and a dimmed layer behind it. It closes with ✕, a tap on the dimmed area, or Android back, and you stay where you were. Each alert is a tappable `Tile` that closes the panel and opens its screen. With none: `Nothing needs you right now.` No route, so there's no tab-bar special case.
- **The dot:** the fixed bar loads the alerts whenever its screen comes into view.

## Left to the builder

- Exact sizes and spacing of the gear, bell and dot, using theme tokens (the dot uses `colors.danger`).
