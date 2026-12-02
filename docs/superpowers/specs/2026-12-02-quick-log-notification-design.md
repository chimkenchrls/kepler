# Quick log notification

Decided with the user on 2026-12-02. Open question "Quick log from outside the app?" in `docs/vision.md`.

## Why

Small cash buys like ₱40 pamasahe get forgotten because opening Kepler is a step too many. The 9 PM reminder catches them at night; this makes logging take seconds, right when you pay.

## Goals

- A **pinned, silent notification** in the notification bar: "Spent something?" / "Tap to log".
- Tapping it opens the existing **Add form** (`/entry`): amount box focused, Account already set to the last-used one. For a cash jeep ride that's: type 40 → tap Transport → Save.
- It stays in the bar after a tap.
- On/Off switch on the reminder settings screen (More). **Off by default.**
- While it's on, opening Kepler puts it back if it's gone (phone restart, or swiped away on Android 14+, where pinned notifications can be swiped).
- Fix alongside: tapping the 9 PM reminder opens **Entries**, as its text already says, instead of Home.

## Non-goals

- Typing the amount inside the notification, or a home-screen widget. Both need a development build. The SDK 58 docs don't show an Android widget button saving without opening the app, nor how a notification text reply reaches the app when it's closed. Revisit if this isn't fast enough after a week of use.
- Any change to the Add form.
- Showing today's number in the notification: it would go stale, since Expo Go can't update it in the background.

## Anti-goals

- Sound or buzz from the pinned notification, including when Kepler re-posts it on open.
- Asking for notification permission before the user turns it on.
- A switch that says On while Kepler won't put the notification back.

## Approaches

1. **Pinned notification that opens the Add form** (picked). Works in Expo Go with what's installed (`expo-notifications` local notifications). About 4 taps.
2. **Notification with a text box** ("40 jeep" saved without opening). Fewest taps, but needs a development build plus a background task, and the docs don't confirm it works with the app closed.
3. **Home-screen widget** (`expo-widgets`). Needs a development build; per the SDK 58 docs a widget can't save on its own, only open the app, so it's no faster than 1.

## Design

- **Setting:** a `quick_log` row in `settings` (`'on'` / `'off'`), so Kepler knows to re-post it. My call: read from the database, not from the notification bar, because a swiped-away notification would otherwise read as Off.
- **On:** create the Android channel `quick-log` ("Quick log") with `AndroidImportance.LOW` (no sound, no pop-down); ask permission if needed, the same way the reminder does (same "Notifications are off…" message when blocked); then present it immediately with identifier `quick-log`, `sticky: true`, `autoDismiss: false`, `data: { url: '/entry' }`, trigger `{ channelId: 'quick-log' }`. Then save `quick_log = on`.
- **Off:** `dismissNotificationAsync('quick-log')`, save `quick_log = off`.
- **Re-post:** each time Kepler opens with `quick_log = on`, present it again under the same identifier, which replaces rather than stacks. Skip silently if permission has since been taken away.
- **Silence while Kepler is open:** the foreground handler in `src/app/_layout.tsx` plays no sound and shows no banner for `quick-log`.
- **Taps:** the root layout follows `data.url` with `router.push`, using the SDK 58 docs' `getLastNotificationResponse` + `addNotificationResponseReceivedListener` pattern, so a tap works whether Kepler was closed or open. The 9 PM reminder gets `data: { url: '/entries' }`. A reminder scheduled before this change has no `url` and still opens Home until it's turned off and on once.
- **Save from a cold start:** when the tap is what opened Kepler, Save and back must land on Home, not close the app.

## Left to the builder

- Settings screen layout: a second section on the reminder screen, and whether its More row title changes (e.g. "Notifications").
- Checking on the phone whether `sticky` holds in Expo Go.
