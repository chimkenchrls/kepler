# Smart 9 PM Reminder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The 9 PM reminder only fires on days that don't count toward the streak yet, names the streak, and opens Home.

**Architecture:** A pure rule picks the next 7 nights and their text. `src/notifications/reminder.ts` turns those into one-time `DATE` notifications and redoes them in `refreshReminder(db)`, which runs when Kepler opens and every time it goes to the background. On/Off moves from "is it scheduled?" to the `reminder` setting.

**Tech Stack:** Expo SDK 58, `expo-notifications` ~58.1.11, expo-sqlite, Jest.

**Spec:** `docs/superpowers/specs/2026-12-12-smart-reminder-design.md`

Work on a feature branch (`smart-reminder`).

## Global Constraints

- Time: 21:00 phone-local. Channel `reminders` (already created by `turnReminderOn`). No `SCHEDULE_EXACT_ALARM`, no new dependency, no new permission.
- Identifiers: `evening-reminder-YYYY-MM-DD`. The old daily one is exactly `evening-reminder`, and both start with `REMINDER_ID` (`'evening-reminder'`).
- Copy with a streak: title `Keep your ${n}-day streak`, body `Log today's spending.` Without one: title `Did you log your spending today?`, body `Tap to open Kepler.`
- Tap opens Home: `data: { url: '/' }`.
- Off by default. A day "counts" exactly as the streak counts it (`loadStreak(db, today).todayCounts`).
- Run `npx tsc --noEmit`, `npx expo lint` and `npx jest` before a task is done.

## Review Focus

1. **Upgrade from 1.0.1 with the reminder on:** the old daily `evening-reminder` is scheduled and no `reminder` setting exists, so it must stay on with one set of reminders (old daily cancelled, never doubled). Test in Task 1.
2. **Permission taken away in Android settings:** `refreshReminder` must neither prompt nor throw, and must leave the setting on, so it comes back once allowed. Test in Task 1.
3. **Opening at 22:00 without having logged:** tonight is gone, so the first night is tomorrow, with the plain text (the streak will have ended by then). Test in Task 1.
4. **Turning it off:** every `evening-reminder*` is cancelled and a later refresh schedules nothing. Test in Task 1.
5. **Year end:** from 2026-12-28 the nights run into 2027-01-03. Test in Task 1.

---

### Task 1: Nights rule and the reminder module

**Files:**
- Create: `src/rules/reminder.ts`, `src/rules/reminder.test.ts`
- Modify: `src/notifications/reminder.ts` (rewrite), `src/notifications/reminder.test.ts` (rewrite), `src/db/settings.ts:5-8` (add `'reminder'` to `SettingKey`)

**Interfaces:**
- Consumes: `today`, `addDays` from `src/rules/dates.ts`; `loadStreak(db, today): Promise<{ days; todayCounts; ... }>` from `src/db/streak.ts`; `getSetting`/`setSetting` from `src/db/settings.ts`; `allowNotifications()` from `src/notifications/permission.ts`.
- Produces:
  - `type Night = { date: string; title: string; body: string }` and `reminderNights(now: Date, todayCounts: boolean, streakDays: number): Night[]` in `src/rules/reminder.ts`
  - In `src/notifications/reminder.ts`: `REMINDER_ID = 'evening-reminder'`, `isReminderOn(db): Promise<boolean>`, `turnReminderOn(db): Promise<'on' | 'blocked'>`, `turnReminderOff(db): Promise<void>`, `refreshReminder(db, now: Date = new Date()): Promise<void>`

- [ ] **Step 1: Write failing tests for `reminderNights` in `src/rules/reminder.test.ts`**

`streakDays` is `loadStreak().days`: through today when today counts, through yesterday when it doesn't.

```ts
const at = (s: string) => new Date(s); // local time
test('today not counted, before 9 PM: tonight first, with the streak', () => {
  const n = reminderNights(at('2026-12-12T15:00'), false, 12);
  expect(n.map((x) => x.date)).toEqual(['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']);
  expect(n[0]).toMatchObject({ title: 'Keep your 12-day streak', body: "Log today's spending." });
  expect(n[1]).toMatchObject({ title: 'Did you log your spending today?', body: 'Tap to open Kepler.' });
});
test('today counted: starts tomorrow, with the streak', () => {
  const n = reminderNights(at('2026-12-12T15:00'), true, 13);
  expect(n[0]).toMatchObject({ date: '2026-12-13', title: 'Keep your 13-day streak' });
  expect(n).toHaveLength(7);
});
test('not counted, after 9 PM: starts tomorrow, plain text', () => {
  const n = reminderNights(at('2026-12-12T22:00'), false, 12);
  expect(n[0]).toMatchObject({ date: '2026-12-13', title: 'Did you log your spending today?' });
});
test('no streak: plain text', () => {
  expect(reminderNights(at('2026-12-12T15:00'), false, 0)[0].title).toBe('Did you log your spending today?');
});
test('runs past the year end', () => {
  expect(reminderNights(at('2026-12-28T10:00'), false, 0).at(-1)!.date).toBe('2027-01-03');
});
```

- [ ] **Step 2: Run `npx jest src/rules/reminder.test.ts`.** Expected: FAIL, the module isn't there yet.

- [ ] **Step 3: Implement `reminderNights` in `src/rules/reminder.ts`.** First night = `today(now)` when `!todayCounts && now.getHours() < 21`, else `addDays(today(now), 1)`; 7 consecutive dates. The first night shows the streak when `streakDays > 0` and (first night is today, or `todayCounts`); every other night is plain. Copy as in Global Constraints. Put the spec path in a header comment, like the other rule files.

- [ ] **Step 4: Run `npx jest src/rules/reminder.test.ts`.** Expected: PASS.

- [ ] **Step 5: Rewrite `src/notifications/reminder.test.ts` with failing tests**

Mock `expo-notifications` (add `SchedulableTriggerInputTypes: { DATE: 'date' }`), `../db/settings` (a `Map` behind `getSetting`/`setSetting`, as in `src/db/streak.test.ts`) and `../db/streak` (`loadStreak` resolves `{ days: 12, todayCounts: false }`). Use `now = new Date('2026-12-12T15:00')`.

- `refreshReminder` with `reminder = 'on'` and permission granted: cancels every scheduled id starting with `evening-reminder` (seed `getAllScheduledNotificationsAsync` with `evening-reminder-2026-12-11` and `quick-log`; `quick-log` is not cancelled), then schedules 7. The first call equals:
  ```ts
  { identifier: 'evening-reminder-2026-12-12',
    content: { title: 'Keep your 12-day streak', body: "Log today's spending.", data: { url: '/' } },
    trigger: { type: 'date', date: new Date(2026, 11, 12, 21, 0), channelId: 'reminders' } }
  ```
- `refreshReminder` with no `reminder` setting and the old daily `evening-reminder` scheduled: saves `reminder = 'on'`, cancels `evening-reminder` and schedules 7 (Review Focus 1).
- `refreshReminder` with no setting and nothing scheduled: schedules nothing and writes no setting.
- `refreshReminder` with `reminder = 'off'`: schedules nothing.
- `refreshReminder` with `reminder = 'on'` but permission not granted: never calls `requestPermissionsAsync`, schedules nothing, doesn't throw, and the setting stays `'on'` (Review Focus 2).
- `turnReminderOn(db)`: creates the channel before checking permission (keep that existing order assertion); when allowed, saves `'on'` and schedules 7, returning `'on'`; when refused, at the prompt or for good, returns `'blocked'`, schedules nothing and doesn't save `'on'` (keep the three existing permission cases).
- `turnReminderOff(db)`: saves `'off'` and cancels every `evening-reminder*` id (Review Focus 4).
- `isReminderOn(db)`: true only for `'on'`.

- [ ] **Step 6: Run `npx jest src/notifications/reminder.test.ts`.** Expected: FAIL.

- [ ] **Step 7: Rewrite `src/notifications/reminder.ts`** with the Produces signatures. `refreshReminder` does the upgrade check first (setting `null` and an `evening-reminder` scheduled → save `'on'`), returns early when off or when `getPermissionsAsync()` isn't granted (never prompts, as `restoreQuickLog` doesn't), then cancels and reschedules from `loadStreak(db, today(now))` and `reminderNights`. Each night's trigger date is `new Date(y, m - 1, d, 21, 0)` from the night's date. `turnReminderOn` keeps the channel-then-permission order, saves `'on'`, then calls `refreshReminder`. Update the file's header comment to point to both specs.

- [ ] **Step 8: Run `npx jest src/notifications src/rules/reminder.test.ts && npx tsc --noEmit`.** Expected: tests PASS. tsc reports errors only in `src/app/settings/reminder.tsx`, which still calls the old signatures; Task 2 fixes them.

- [ ] **Step 9: Commit**

```bash
git add src/rules/reminder.ts src/rules/reminder.test.ts src/notifications/reminder.ts src/notifications/reminder.test.ts src/db/settings.ts
git commit -m "Smart reminder: only on days that don't count yet"
```

---

### Task 2: Run it on open and on leaving, and update Settings → Reminders

**Files:**
- Modify: `src/notifications/useNotifications.ts`, `src/app/settings/reminder.tsx`

**Interfaces:**
- Consumes: `refreshReminder`, `isReminderOn`, `turnReminderOn`, `turnReminderOff` from Task 1 (all take `db`).

- [ ] **Step 1: In `useNotifications`, refresh on open and on leaving.** In the existing `[db]` effect, add `refreshReminder(db).catch(() => {})` beside `restoreQuickLog`. Add an `AppState.addEventListener('change', ...)` (from `react-native`, removed on cleanup, deps `[db]`) that calls `refreshReminder(db).catch(() => {})` when the state becomes `'background'`. One line on why: leaving the app covers every way today can start or stop counting. Update the hook's doc comment.

- [ ] **Step 2: Update `src/app/settings/reminder.tsx`.** Pass `db` to `isReminderOn`, `turnReminderOn` and `turnReminderOff`. Label: `9 PM, if you haven't logged`. Body: `“Keep your 12-day streak.” Only on days you haven't logged anything or tapped “I spent nothing today”. Tap it to open Kepler.` Keep the "few minutes late" line. Update the doc comment.

- [ ] **Step 3: Run `npx tsc --noEmit && npx expo lint && npx jest`.** Expected: all clean and passing.

- [ ] **Step 4: Commit**

```bash
git add src/notifications/useNotifications.ts src/app/settings/reminder.tsx
git commit -m "Smart reminder: refresh on open and on leaving; Settings copy"
```

---

### After the tasks

One reviewer over the branch, then the phone test in the development build: turn it on before 21:00 without logging (it comes, names the streak, opens Home); log something, leave the app (no reminder tonight); turn it off. Then mark it in `CLAUDE.md` and `docs/vision.md`.
