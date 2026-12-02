# Evening Reminder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 9 PM daily local notification, turned on and off in More.

**Architecture:** `src/notifications/reminder.ts` wraps `expo-notifications` in three functions; a small `src/app/reminder.tsx` screen shows On / Off chips. Nothing is stored in SQLite.

**Tech Stack:** Expo SDK 58, `expo-notifications`, Expo Router, Jest (jest-expo).

**Spec:** `docs/superpowers/specs/2026-12-02-evening-reminder-design.md`.

## Global Constraints

- Install with `npx expo install expo-notifications`. Check it lands in `dependencies`.
- House components and `src/theme.ts` tokens only; no hard-coded colours.
- Before the commit, all pass: `npx tsc --noEmit`, `npx expo lint` (0 warnings), `npx jest`, `npx expo-doctor`, `npx expo export --platform android`.
- Commit straight to `main`, ending with `Closes #<issue>`, with **no** Claude attribution line.

## Review Focus

1. **Permission refused for good** (`canAskAgain: false`): `turnReminderOn` returns `'blocked'` and schedules nothing. Test below.
2. **Turning On twice** leaves one scheduled reminder: it cancels `evening-reminder` before scheduling. Test below.
3. **The app is open at 9 PM:** the notification still shows (a `setNotificationHandler` in the root layout).
4. **The channel exists before the permission request** (Android 13+ prompt). Test checks call order.
5. **Off really cancels:** `turnReminderOff` cancels `evening-reminder`.

---

### Task 1: Evening reminder

**Files:**
- Create: `src/notifications/reminder.ts`, `src/notifications/reminder.test.ts`, `src/app/reminder.tsx`
- Modify: `src/app/(tabs)/more.tsx` (a `LINKS` row: `Evening reminder` / `A nudge at 9 PM to log your cash` / `/reminder`), `src/app/_layout.tsx` (register `reminder` like `daily`; call `Notifications.setNotificationHandler` once at module level so a 9 PM notification shows while the app is open), `package.json`

**Interfaces:**
- `export const REMINDER_ID = 'evening-reminder'`
- `isReminderOn(): Promise<boolean>`: true when `getAllScheduledNotificationsAsync()` has `REMINDER_ID`.
- `turnReminderOn(): Promise<'on' | 'blocked'>`
- `turnReminderOff(): Promise<void>`

- [ ] **Step 1: Install** `npx expo install expo-notifications`; read the SDK 58 page (https://docs.expo.dev/versions/v58.0.0/sdk/notifications/) for the exact `setNotificationHandler` return fields.
- [ ] **Step 2: Write failing tests** (`jest.mock('expo-notifications')` with jest.fn stubs):
  - `turnReminderOn` with permission granted: `setNotificationChannelAsync('reminders', …)` is called before `requestPermissionsAsync`/`getPermissionsAsync`; `cancelScheduledNotificationAsync(REMINDER_ID)` then `scheduleNotificationAsync` with `identifier: REMINDER_ID`, content title `Did you log all your cash today?`, body `Tap to check your Entries.`, trigger `{ type: DAILY, hour: 21, minute: 0, channelId: 'reminders' }`; returns `'on'`.
  - Not granted, `canAskAgain: true`: requests; if the request is denied, returns `'blocked'` and doesn't schedule.
  - Not granted, `canAskAgain: false`: doesn't request, returns `'blocked'`, doesn't schedule.
  - `isReminderOn` true/false from `getAllScheduledNotificationsAsync`; `turnReminderOff` cancels `REMINDER_ID`.
- [ ] **Step 3: Run** `npx jest src/notifications`. Expected: FAIL.
- [ ] **Step 4: Implement** `reminder.ts`. Channel name `Evening reminder`, default importance.
- [ ] **Step 5: Run** `npx jest src/notifications`. Expected: PASS.
- [ ] **Step 6: Screen** `src/app/reminder.tsx`: header crumb `KEPLER / MORE`, title `Evening reminder`; a `Surface` with `Label` `9 PM every night`, On / Off `Chip`s (from `isReminderOn` on mount); On calls `turnReminderOn`, and on `'blocked'` stays Off and shows "Notifications are off for Kepler. Turn them on in Android Settings → Apps → Kepler → Notifications."; Off calls `turnReminderOff`. A `bodySmall` line: "It can come a few minutes late: Android sometimes delays it to save battery."
- [ ] **Step 7: Wire More and the layout**, run every Global Constraints check, commit "Evening reminder" ending with `Closes #<issue>`, push, and watch CI.
