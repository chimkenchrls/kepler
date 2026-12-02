# Evening reminder

Decided with the user on 2026-12-02. Idea from `docs/research/2026-12-02-cashtra.md` (Cashtra's evening summary).

## Why

The user forgets to log small cash buys like pamasahe. A nightly nudge catches them while the day is still fresh. (The fix after the fact is logging the gap as Untracked.)

## Goals

- Every night at **9 PM**: "Did you log all your cash today?" / "Tap to check your Entries." Tapping it opens Kepler.
- More → **Evening reminder**: On / Off. **Off by default.**

## Non-goals

- A time setting (9 PM suits the user).
- Skipping nights the user already logged: that needs background code, which Expo Go can't run.
- Logging from the notification itself (needs a development build; planned separately).

## Anti-goals

- Asking for notification permission before the user turns the reminder on.
- A switch that says On while nothing is scheduled.

## Approach

Only one way fits Expo Go: a **repeating local notification** from `expo-notifications` (SDK 58 docs: "Local notifications (in-app notifications) remain available in Expo Go"; `DailyTriggerInput` supports Android). The phone keeps the schedule, so Kepler needn't be open, and the library reschedules after a reboot (`RECEIVE_BOOT_COMPLETED`). A background task was ruled out (`expo-task-manager` isn't available in Expo Go on Android).

## Design

- **No database change.** On/Off is read from the phone: the reminder is on when a notification with identifier `evening-reminder` is scheduled.
- **On:** create the Android channel `reminders` ("Evening reminder") first (the Android 13+ permission prompt only appears once a channel exists), ask permission if needed, then schedule `DAILY` at 21:00 with identifier `evening-reminder` (cancelling any old one first).
- **Permission refused and Android won't ask again:** stay Off and say "Notifications are off for Kepler. Turn them on in Android Settings → Apps → Kepler → Notifications."
- **Off:** cancel `evening-reminder`.
- It can arrive a few minutes late: Android's default "best effort" alarms may be deferred to save battery.
