# Smart 9 PM reminder

## Why

The 9 PM reminder ("Did you log all your cash today?") fires every night, even after you've logged everything. Reminders that nag after the job is done are the kind people turn off. Forgetting a ₱40 cash buy is what breaks Safe to spend, so the reminder should only come on days that need it, and the new streak gives it a reason to matter.

## What changes for the user

- The reminder only comes on days with **no Entry dated today and no "I spent nothing today"**: the same rule that counts a streak day.
- Text: **"Keep your 12-day streak"** / "Log today's spending." With no streak yet: "Did you log your spending today?" / "Tap to open Kepler."
- Tapping it opens **Home**, where both + and "I spent nothing today" are one tap away. *(My call: Entries, today's target, has neither.)*
- Still 9 PM, still at most one a day, still turned on in Settings → Reminders, still off by default. The screen's line becomes: "Only on days you haven't logged anything."
- No new setting, screen or notification.

## Approaches

1. **Schedule the next 7 nights ahead; tonight's goes away once today counts** (picked). Uses the installed `expo-notifications` and no new permission. A week without opening Kepler ends the reminders, which is a fair place to stop.
2. Background check at 9 PM: a new library, and Android often delays background jobs by hours.
3. Only change the wording: still nags after you've logged.

## How it works

- Seven one-time notifications (SDK 58 `SchedulableTriggerInputTypes.DATE`, channel `reminders`) at 21:00 local time, with identifiers `evening-reminder-YYYY-MM-DD`. The first night is today if today doesn't count yet and it's before 21:00; otherwise tomorrow.
- Only the first night shows the streak number (`streakOf(...).days` from `loadStreak`), because later nights depend on what gets logged. Nights 2–7 use the plain "no streak" text.
- **One function, `refreshReminder(db)`**: if the reminder is off, do nothing; otherwise cancel every scheduled `evening-reminder*` and schedule the seven again from the current data.
- **When it runs:** when Kepler opens, and **every time Kepler goes to the background** (`AppState`). Leaving the app covers adding, deleting, Orbi's cards, "spent nothing" and restoring a backup in one place, without touching each screen. Also when the user turns it on.
- **On/Off moves into settings** (`reminder` = `on`/`off`, like `quick_log`), because seven used-up notifications would otherwise read as Off.
- **Upgrading from 1.0.1:** on first open, if the old daily `evening-reminder` is scheduled, save `reminder = on`, cancel it and schedule the new seven. If nothing is scheduled it stays off.
- Delivery is approximate, as the daily one is today: no `SCHEDULE_EXACT_ALARM` (Android 14 denies it by default, and Play restricts it to alarm and calendar apps).

## Non-goals

Bill reminders (after Google Play), budget warnings (you see Safe to spend change as you log), smart timing, location nudges, a choice of time.

## Left to the builder

- If an Entry is saved while Kepler is open past 21:00, tonight's reminder may still show. That's acceptable for now.
- Tests: which nights get scheduled (before/after 21:00, today counted or not), the first night's text with and without a streak, the upgrade from the daily reminder, and turning off cancelling all seven.
- After the build, test on the phone: the 9 PM reminder was never confirmed there.
