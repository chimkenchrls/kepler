# Quick Log Notification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pinned, silent "Tap to log" notification that opens the Add form, turned on next to the evening reminder; and the 9 PM reminder's tap opens Entries.

**Architecture:** `src/notifications/quickLog.ts` wraps `expo-notifications` plus one `settings` row (`quick_log`). A shared `allowNotifications()` holds the permission logic the reminder already has. A hook in the tabs layout (inside the navigator and the `SQLiteProvider`) re-posts the notification on open and follows `data.url` on taps.

**Tech Stack:** Expo SDK 58, `expo-notifications` (already installed), `expo-sqlite`, Expo Router, Jest (jest-expo).

**Spec:** `docs/superpowers/specs/2026-12-02-quick-log-notification-design.md`

## Global Constraints

- No new dependencies. Read https://docs.expo.dev/versions/v58.0.0/sdk/notifications/ before writing the calls (`sticky`, `autoDismiss`, `trigger: { channelId }`, `dismissNotificationAsync`, `getLastNotificationResponse`, `addNotificationResponseReceivedListener`, `clearLastNotificationResponse`).
- Copy, exact: notification title `Spent something?`, body `Tap to log`; channel id `quick-log`, name `Quick log`, `AndroidImportance.LOW`; identifier `quick-log`.
- Blocked message, reused as is: "Notifications are off for Kepler. Turn them on in Android Settings → Apps → Kepler → Notifications."
- House components and `src/theme.ts` tokens only.
- Before the commit, all pass: `npx tsc --noEmit`, `npx expo lint` (0 warnings), `npx jest`, `npx expo-doctor`, `npx expo export --platform android`.
- Commit straight to `main`, ending with `Closes #<issue>`, with **no** Claude attribution line.

## Review Focus

1. **Kepler re-posts it while open:** no sound and no pop-down. The foreground handler returns `shouldPlaySound: false, shouldShowBanner: false` for `quick-log`. Test: `quietFor` below.
2. **Permission taken away after turning on:** `restoreQuickLog` doesn't prompt and doesn't post. Test below.
3. **The tap is what opened Kepler:** the tap still lands on the Add form, and Save/back returns to Home instead of closing the app. Phone check: the hook lives in the tabs layout, so Home is under `/entry`.
4. **Blocked on turn-on:** the setting stays `off`, so the next open doesn't keep trying. Test below.
5. **Turning On twice:** still one notification, because it's the same identifier.

---

### Task 1: Quick log notification

**Files:**
- Create: `src/notifications/permission.ts`, `src/notifications/quickLog.ts`, `src/notifications/quickLog.test.ts`, `src/notifications/useNotifications.ts`
- Modify: `src/notifications/reminder.ts` (use `allowNotifications`; add `data: { url: '/entries' }` to the content), `src/notifications/reminder.test.ts` (expected content gains `data`), `src/db/settings.ts` (`SettingKey` gains `'quick_log'`), `src/app/_layout.tsx` (handler quiet for `quick-log`), `src/app/(tabs)/_layout.tsx` (call `useNotifications()`), `src/app/reminder.tsx` (a second section), `src/app/(tabs)/more.tsx` (row becomes `Reminders` / `9 PM nudge and a tap-to-log notification`)

**Interfaces:**
- `permission.ts`: `allowNotifications(): Promise<boolean>`: `getPermissionsAsync`, then request only if not granted and `canAskAgain`. This is the reminder's current logic, moved. The channel must still be created **before** it's called.
- `quickLog.ts`:
  - `export const QUICK_LOG_ID = 'quick-log'`
  - `isQuickLogOn(db: SQLiteDatabase): Promise<boolean>`: `getSetting(db, 'quick_log') === 'on'`
  - `turnQuickLogOn(db): Promise<'on' | 'blocked'>`: channel, `allowNotifications`, present, then `setSetting(db, 'quick_log', 'on')`
  - `turnQuickLogOff(db): Promise<void>`: `dismissNotificationAsync(QUICK_LOG_ID)`, `setSetting(db, 'quick_log', 'off')`
  - `restoreQuickLog(db): Promise<void>`: if on **and** `getPermissionsAsync().granted`, present. It never requests permission.
  - `quietFor(identifier: string): boolean`: `identifier === QUICK_LOG_ID`, used by the root handler
  - Presenting = `scheduleNotificationAsync({ identifier: QUICK_LOG_ID, content: { title: 'Spent something?', body: 'Tap to log', data: { url: '/entry' }, sticky: true, autoDismiss: false }, trigger: { channelId: 'quick-log' } })`
- `useNotifications.ts`: `useNotifications(): void`. On mount it calls `restoreQuickLog(db)`. It follows `notification.request.content.data?.url` with `router.push` for `getLastNotificationResponse()` and for each `addNotificationResponseReceivedListener` event, then `clearLastNotificationResponse()`, per the SDK 58 docs' Expo Router example.

- [ ] **Step 1: Write failing tests** in `quickLog.test.ts`. Mock `expo-notifications` as `reminder.test.ts` does, with `AndroidImportance: { LOW: 4 }`, `dismissNotificationAsync` added, and `jest.mock('../db/settings')`:
  - `turnQuickLogOn` granted: `setNotificationChannelAsync('quick-log', { name: 'Quick log', importance: 4 })` is called before `getPermissionsAsync`; `scheduleNotificationAsync` is called with exactly the call in Interfaces; `setSetting(db, 'quick_log', 'on')`; returns `'on'`.
  - `turnQuickLogOn` refused (`canAskAgain: false`): returns `'blocked'`, no `requestPermissionsAsync`, no schedule, no `setSetting`.
  - `turnQuickLogOff`: `dismissNotificationAsync('quick-log')` and `setSetting(db, 'quick_log', 'off')`.
  - `restoreQuickLog`: setting `'on'` + granted → schedules once; setting `'on'` + not granted → no schedule and no `requestPermissionsAsync`; setting `null` → no schedule.
  - `quietFor('quick-log')` is true; `quietFor('evening-reminder')` is false.
  - In `reminder.test.ts`, the expected content gains `data: { url: '/entries' }`.
- [ ] **Step 2: Run** `npx jest src/notifications`. Expected: FAIL (no `quickLog` module; reminder content mismatch).
- [ ] **Step 3: Implement** `permission.ts`, `quickLog.ts`, the `reminder.ts` changes and the `SettingKey` addition.
- [ ] **Step 4: Run** `npx jest src/notifications`. Expected: PASS.
- [ ] **Step 5: Wire the app.**
  - Root handler: `handleNotification: async (n) => quietFor(n.request.identifier) ? { shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false } : <today's values>`.
  - `useNotifications()` goes in the tabs layout. Don't put it in the root layout: it renders `null` until fonts load, so a push from there can run before the navigator exists.
  - `reminder.tsx`: header title `Reminders`. Keep the 9 PM section. Add a second `Surface`: `Label` `Quick log`, body "A silent notification that stays in your notification bar. Tap it to open Add.", On / Off `Chip`s driven by `isQuickLogOn`/`turnQuickLogOn`/`turnQuickLogOff`, and the blocked message on `'blocked'`. It gets its own `busy`/`blocked` state, following the existing section's pattern.
- [ ] **Step 6: Run every Global Constraints check.** Commit as "Quick log notification", ending with `Closes #<issue>`. Push and watch CI.

**Phone check, for the user:** turn Quick log on → it appears with no sound. Tap it → the Add form opens with the keyboard up. Save ₱40 → you're on Home. Swipe the notification away (if Android allows) or restart the phone, then open Kepler → it's back. Turn it off → it's gone. Turn the 9 PM reminder off and on once, then check that tapping it opens Entries.
