# Fixed Top Bar and Alerts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One fixed top bar (logo, gear, bell) on every main screen, each screen's title in its own scrolling header, and a bell that opens live alerts.

**Architecture:** `Screen` draws the fixed bar plus a screen header for main screens, and keeps #59's compact bar for forms. A pure rule `listAlerts` builds the alerts from today's number, the month's spending and the Backup status. `loadAlerts` fetches those inputs, and both the Alerts screen and the bell's dot use it.

**Tech Stack:** Expo SDK 58, Expo Router (`expo-router/js-tabs`), expo-sqlite, lucide-react-native, Jest.

**Spec:** `docs/superpowers/specs/2026-12-02-top-bar-and-alerts-design.md` (its tables give every alert text, link, title and slot, verbatim).

## Global Constraints

- House components and `src/theme.ts` tokens only. Icons come from `lucide-react-native` (`Settings`, `Bell`), already installed.
- Read the Expo Router SDK 58 docs before hiding the Alerts route from the tab bar. Follow the installed types.
- Before each commit, all pass: `npx tsc --noEmit`, `npx expo lint` (0 warnings), `npx jest`, `npx expo-doctor`, `npx expo export --platform android`.
- One commit per task, straight to `main`, ending with `Closes #<issue>`, with **no** Claude attribution line. Push, then watch CI.

## Review Focus

1. **The dot after fixing something:** make a Backup, come back, and the dot is gone. It reloads on focus. Phone check.
2. **Two over-limit lines** give two alerts, in `overLines` order. Test below.
3. **A `late` state with over-limit lines and a Backup due** lists all of them, in the spec's order. Test below.
4. **`due`, `ok` and `empty` states** give no today's-number alert. Test below.
5. **Forms** (Add, Account, Category) show no gear or bell. Phone check.

---

### Task 1: Fixed top bar and screen headers

**Files:**
- Modify: `src/components/Screen.tsx`, `src/components/MonthSwitcher.tsx` (back to showing the year only, since the title shows the month), and every caller of `Screen` (headers per the spec's screen-header table; the forms keep their current compact header)

**Interfaces:**
- Produces: `type Header = { title: string; back?: string; right?: React.ReactNode } | { crumb: string; back?: boolean; left?: React.ReactNode }`. The first is a main screen and the second a form. Tell them apart by `'title' in header`.
- Main screens: the fixed glass bar draws logo + `KEPLER`, then a gear `Pressable` (`accessibilityLabel="Settings"`, `router.navigate('/more')`) and a bell `Pressable` (`accessibilityLabel="Alerts"`, `router.navigate('/alerts')`). Until Task 2 creates `/alerts`, the bell may point there and fail to type-check only if typed routes are on. They aren't in this repo. The screen header is the first child of the scroll content: an optional `← {back}` link (`type.label`, `router.back()`), then a row with the title (`type.title`, one line) and `right`.
- Consumes from Task 2: nothing. Task 2 adds the dot.

- [ ] **Step 1:** Change `Screen` and `MonthSwitcher`. Update every caller per the spec table. Run `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 2:** Run every Global Constraints check. Commit as "Fixed top bar", ending with `Closes #<issue>`. Push and watch CI.

### Task 2: Alerts

**Files:**
- Create: `src/rules/alerts.ts`, `src/rules/alerts.test.ts`, `src/db/alerts.ts`, `src/app/(tabs)/alerts.tsx`
- Modify: `src/app/(tabs)/_layout.tsx` (register `alerts`, hidden from the bar), `src/components/TabBar.tsx` (skip hidden routes, so the bar doesn't draw a sixth button), `src/components/Screen.tsx` (the dot), `src/app/(tabs)/index.tsx` (remove the Backup tile and its `nudge` loading)

**Interfaces:**
- Consumes: `Daily` (`src/rules/daily.ts`), `CycleKind` (`src/db/daily.ts`), `overLines` (`src/rules/budget.ts`), `needsBackupNudge` and `lastBackupLabel` (`src/rules/backup.ts`), `formatAmount` (`src/rules/money.ts`), `getBackupStatus`, `monthSpending`, `loadDaily`.
- Produces:
  - `type Alert = { key: string; text: string; href: Href }`
  - `listAlerts(input: { daily: Daily; kind: CycleKind; over: { name: string; over: number }[]; backup: { nudge: boolean; label: string } }): Alert[]`
  - `loadAlerts(db: SQLiteDatabase, now?: Date): Promise<Alert[]>`: today's date, `loadDaily`, `monthSpending` for this month → `overLines`, and `getBackupStatus` → `needsBackupNudge` / `lastBackupLabel`.

- [ ] **Step 1: Write failing tests** in `alerts.test.ts`:
  - `late` + kind `allowance` → `[{ text: 'Your allowance is late. Log it when it comes.', href: '/entry' }]` (compare with `toMatchObject`).
  - `setup` + `salary` → `Set when your last salary came.` → `/more/daily`. `noPool` → `Pick which Accounts count for today's number.` → `/more/accounts`.
  - `ok`, `due` and `empty` → no today's-number alert.
  - Two over lines (`Food` 32000, `Everything else` 5000 centavos) → `Food is ₱320 over its limit.` then `Everything else is ₱50 over its limit.`, both → `/budget`.
  - Backup `{ nudge: true, label: '9 days ago' }` → `Back up your changes. Last Backup: 9 days ago.` → `/more/backup`. `nudge: false` → none.
  - All at once (`late`, two over lines, backup) → five alerts in that order, with unique `key`s.
- [ ] **Step 2:** Run `npx jest src/rules/alerts`. Expected: FAIL.
- [ ] **Step 3:** Implement `listAlerts` and `loadAlerts`.
- [ ] **Step 4:** Run `npx jest src/rules/alerts`. Expected: PASS.
- [ ] **Step 5: Wire it.**
  - Alerts screen: header `{ title: 'Alerts', back: 'BACK' }`, one `Tile` per alert (`router.navigate(href, { withAnchor: true })` for `/more/*`, plain `router.navigate` otherwise), reloaded on focus. With none: `Nothing needs you right now.`
  - The dot: main-screen `Screen` runs `loadAlerts` in `useFocusEffect` and shows a small `colors.danger` dot on the bell when the list isn't empty. The bell's `accessibilityLabel` becomes `Alerts, {n} new` when there are some.
  - Remove Home's Backup tile.
- [ ] **Step 6:** Run every Global Constraints check. Commit as "Alerts", ending with `Closes #<issue>`. Push and watch CI.

**Phone check, for the user:** every main screen has the same top bar with gear and bell. Each screen's title scrolls with the content. The gear opens More. The bell shows a dot when something needs you, opens Alerts with the bottom bar still there, and each alert opens its screen. After you fix one (for example, back up), the alert and the dot are gone. Home has no Backup tile. The Add form and the Account/Category forms have no gear or bell.
