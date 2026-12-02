# One Top Bar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every screen's top bar matches Home's compact row, and the tab bar stays visible on More's screens.

**Architecture:** `Screen`'s header loses its big-title variant. More's five screens move into a Stack nested in the More tab.

**Tech Stack:** Expo SDK 58, Expo Router (`expo-router/js-tabs` + `Stack`), React Native.

**Spec:** `docs/superpowers/specs/2026-12-02-one-top-bar-design.md` (its table gives every crumb and slot, verbatim).

## Global Constraints

- Read the Expo Router docs for SDK 58 before moving routes, for nesting a Stack in a tab and for the setting that makes `index` sit under a screen pushed from another tab (`unstable_settings` / anchor). Follow the installed `expo-router` types.
- House components and `src/theme.ts` tokens only.
- Before the commit, all pass: `npx tsc --noEmit`, `npx expo lint` (0 warnings), `npx jest`, `npx expo-doctor`, `npx expo export --platform android`.
- Commit straight to `main`, ending with `Closes #<issue>`, with **no** Claude attribution line.

## Review Focus

1. **Home → Accounts/Backup/Today's number:** opens inside the More tab with the tab bar visible. Back lands on the More list, not an empty stack.
2. **Account/Category forms opened from the moved screens** still open full-screen, without the tab bar, and Back returns to the list.
3. **Pressing the More tab while on Accounts** returns to the More list (or at least doesn't break).
4. **A long crumb** (`KEPLER / NEW EXPENSE CATEGORY`) stays on one line and is cut off with "…".
5. **Typed routes:** every old href (`/accounts`, `/categories`, `/daily`, `/reminder`, `/backup`) is updated, and `tsc` proves none are left.

---

### Task 1: One top bar, and the tab bar on More's screens

**Files:**
- Modify: `src/components/Screen.tsx` (`Header = { crumb: string; back?: boolean; left?: React.ReactNode; right?: React.ReactNode }`; one compact row; `back` renders the existing back arrow in the left slot; the crumb always uses the `brand` style with `numberOfLines={1}`; delete the title branch and its unused styles), `src/components/MonthSwitcher.tsx` (show `monthLabel(month).toUpperCase()`; update its doc comment)
- Move: `src/app/(tabs)/more.tsx` → `src/app/(tabs)/more/index.tsx`; `src/app/accounts/index.tsx` → `src/app/(tabs)/more/accounts.tsx`; `src/app/categories/index.tsx` → `src/app/(tabs)/more/categories.tsx`; `src/app/daily.tsx`, `src/app/reminder.tsx`, `src/app/backup.tsx` → `src/app/(tabs)/more/`
- Create: `src/app/(tabs)/more/_layout.tsx` (Stack, `headerShown: false`, `contentStyle` background `colors.bg` like the root Stack, with `index` under pushed screens)
- Modify: `src/app/_layout.tsx` (drop the moved screens' `Stack.Screen`s), every caller's `header` (crumbs per the spec table), and the hrefs in `(tabs)/more/index.tsx` and `(tabs)/index.tsx` (`/more/accounts`, `/more/backup`, `/more/daily`, …)
- Delete `monthName` from `src/rules/dates.ts` (and its test) if nothing uses it any more.

- [ ] **Step 1:** Change `Screen` and `MonthSwitcher`. Update every `header={{ … }}` to the spec table. Run `npx tsc --noEmit`. Expected: clean.
- [ ] **Step 2:** Move the routes and add the More Stack. Fix the hrefs. Run `npx tsc --noEmit`. Expected: clean, which proves no old href is left.
- [ ] **Step 3:** Run every Global Constraints check. Commit as "One top bar, tab bar on More's screens", ending with `Closes #<issue>`. Push and watch CI.

**Phone check, for the user:** every screen's top bar looks like Home's. Entries and Budget show `‹ DEC 2026 ›`. More → Accounts (and the other four) keep the bottom bar, and Back returns to More. Home's Accounts tile opens Accounts with the bar visible. New Account and the Add form still hide the bar.
