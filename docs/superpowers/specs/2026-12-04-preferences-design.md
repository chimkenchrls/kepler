# Preferences: name, look, app lock, hide balances

Date: 2026-12-04. Status: approved by the user on 2026-12-04. Builder check done: fixes folded in, no open questions.

## Why

The user wants first-open setup and the More tab to feel like a complete app. They first asked for an email/password account so Kepler opens on other devices, but Kepler is for the user alone for now ("maybe friends later"), and an account does nothing without a server to sync to. So **login waits for the backend (Phase 5)**. Backup & restore already covers moving to a new phone.

What gets built now is four preferences. They come from a survey of 7 budget apps (`docs/research/2026-12-04-budget-app-settings.md`):

- **Name**: asked in setup, used to greet the user on Home.
- **Look**: Dark, Light or Match phone. All 7 apps have dark mode, and several offer the three-way choice.
- **App lock**: all 7 apps have one. It is the biggest gap.
- **Hide balances**: 3 of 7 apps have it. It covers peso amounts when someone else can see the screen.

## Goals

- A new **More → Preferences** screen with the four settings.
- Setup asks for the name as a new, skippable first step (setup becomes 4 steps).
- Switching the look changes every screen instantly, with no restart.
- No new library except `expo-local-authentication`, which is included in Expo Go.

## Non-goals

- Login, email, accounts, sync (Phase 5, with the backend). Noted in `docs/vision.md`.
- A Kepler-only PIN. The lock uses the phone's own fingerprint or screen lock.
- Accent colours, font size, currency, date/number formats, language, start of week. Each is in at most 3 of the 7 apps, and none helps one person paying in ₱.
- Hiding Kepler's content in Android's recent-apps preview (it would need `FLAG_SECURE`). Revisit if it matters.
- A light splash screen. The splash stays dark.
- A quick eye button on Home for hiding balances. Add it only if the Preferences switch proves too slow in real use.

## Anti-goals

- The lock must never shut the user out of their own data. If the phone has no screen lock, the lock does not apply.
- No flash of the wrong look when the app opens (for example, dark for a moment and then light).
- Light mode must not be a poor copy of dark mode. Text keeps at least 4.5:1 contrast, as dark mode does.

## Approaches considered (light mode)

- **A. Theme from a hook (picked by the user).** Each screen reads its colours from a React hook (a function a component calls to get shared values) every time it draws. Switching is instant, and Match phone follows the phone right away. The cost is a small, mechanical change to every file that uses `colors`, `type`, `heroBackground` or `shadow` (about 23 files). This is the standard React Native way, and it needs no new library.
- **B. Pick the colours once at startup.** Fewer changed files. But every switch needs a restart, Match phone only updates on restart, and it depends on a fragile module load order. Rejected.
- **C. A styling library (Unistyles, NativeWind).** Adds a dependency, and some of these need a development build. Rejected.

## Design

### Settings storage

Four new `SettingKey`s in `src/db/settings.ts`, stored in the existing `settings` table:

| Key | Values | Missing means |
|---|---|---|
| `name` | trimmed text, 1–30 characters | no greeting |
| `theme` | `dark`, `light`, `system` | `dark` (nothing changes for the user until they pick) |
| `app_lock` | `on`, `off` | off |
| `hide_balances` | `on`, `off` | off |

The `settings` table is already in the Backup, so these restore with it. If a restored `app_lock = on` lands on a phone with no screen lock, the lock rule below applies (the lock is skipped).

### Preferences screen

A new route at `src/app/(tabs)/more/preferences.tsx`, plus a new first tile in More's `LINKS`: "Preferences", hint "Name, look, app lock, hide balances". It follows the layout of `reminder.tsx`: numbered `Label`s, `Chip` choices, a short `bodySmall` note under each.

```
MORE / PREFERENCES

01  NAME
    [ Charles            ]        saved when you leave the box

02  LOOK
    ( Dark )  ( Light )  ( Match phone )

03  APP LOCK
    ( On )  ( Off )
    Uses your phone's fingerprint or screen lock.

04  HIDE BALANCES
    ( On )  ( Off )
    Shows ₱•••• instead of amounts.
```

- **Name:** saved when the text box loses focus. An empty box clears the name.
- **Look:** takes effect instantly.
- **App lock → On:** first checks `getEnrolledLevelAsync()`. If it returns `NONE`, the switch stays Off and a note says "Set a screen lock on your phone first." Otherwise it asks for one successful `authenticateAsync()` before saving On, so the user proves the lock works before it can lock them out. **Off** saves immediately.
- **Hide balances:** takes effect instantly.

### Setup

`src/app/setup.tsx` gets a new step 1: "What should we call you?", with a text box and a Next pill, and it can be skipped. The other steps move to 2–4 and the label reads "Step N of 4". The "Restore a Backup" link stays on the first step.

### Home greeting

The greeting is Home's title: "Hi, <name>", or "Hi there" with no name, with the date on the right (changed 2026-12-05: the big "Today" title repeated the hero's TODAY label, so the greeting took its place).

### Look (theme)

- `src/theme.ts` keeps `fonts`, `radii` and `space` as they are (they don't change with the look). `colors`, `type`, `heroBackground` and `shadow` each get a dark and a light version.
- A theme context near the root reads the `theme` setting and, for `system`, React Native's `useColorScheme()`. A `useTheme()` hook returns the current `colors`, `type`, `heroBackground` and `shadow`. Every screen and component that uses those switches to the hook. How styles get rebuilt (for example a `useMemo` around `StyleSheet.create`) is the builder's call, but it should be one pattern used everywhere.
- The root layout also follows the theme: the expo-router `ThemeProvider` (`DarkTheme` or `DefaultTheme`, plus Kepler's colours), the `StatusBar` style, `SystemUI.setBackgroundColorAsync`, and the Stack's `contentStyle`.
- `app.json` `userInterfaceStyle` changes from `dark` to `automatic`, so `useColorScheme()` reports the phone's setting. The splash `backgroundColor` stays dark. *(Designer's call)* Kepler also calls React Native's `Appearance.setColorScheme` with the chosen look (`null` for Match phone), so the screens the phone draws itself (date picker, fingerprint prompt, navigation bar) follow Kepler's look and not the phone's. Check this on the phone.
- **No flash:** today the splash hides once the fonts load, which happens before `SQLiteProvider` opens the database. The root layout has to change so the splash hides only after the database is ready and the `theme`, `app_lock` and `hide_balances` settings have been read.
- The `BlurView`s in `TabBar.tsx` and `Screen.tsx` have `tint="dark"` hard-coded. They follow the look too.
- **After a Restore:** `restoreBackup` swaps the data without reloading the app, so the theme, lock and hide-balances state must re-read their settings once a restore finishes.
- **Light palette:** mirror the dark one, with a near-white `bg`, near-black `text`, and the same grey steps reversed. The `rgba(255,255,255,…)` lines and highlights become `rgba(0,0,0,…)`. `danger` gets a darker red that keeps 4.5:1 on white. The hero gradient and the shadow get light versions. The exact values are left to the builder, under the contrast rule.

### App lock

- Uses `expo-local-authentication` (install with `npx expo install`). Its docs list it as included in Expo Go. Face ID on iPhone needs a development build, which doesn't matter for this Android user. Android fingerprint inside Expo Go isn't explicitly confirmed by the docs, so it gets checked on the phone.
- **When it locks:** on every cold start, and when the app comes back to the foreground after at least **60 seconds** away (tracked with `AppState`). The 60-second grace stops it re-locking right after the phone's own PIN screen, the Backup share sheet, or a quick switch to GCash. *(Builder's call recorded as the designer's: 60 s.)*
- **While locked:** a full-screen cover over everything (a React Native `Modal`, because the Alerts card is a `Modal` and an ordinary view can't cover it), with the Kepler logo, "Kepler is locked" and an "Unlock" pill. It calls `authenticateAsync()` immediately, and again when the pill is tapped (the user may cancel the system prompt). Nothing behind the cover is visible, including amounts.
- **Skip rule:** if `app_lock` is on but `getEnrolledLevelAsync()` returns `NONE` (the phone's screen lock was removed, or a Backup was restored on another phone), don't lock. Preferences shows the lock as unavailable with the same note.
- **Tap-to-log notification and deep links:** the lock comes first. The jump to the screen they opened (for example Add) waits until they unlock, so Add's auto-focused amount box doesn't pop the keyboard up over the lock.
- The "should it lock now?" decision (`app_lock` on, has a screen lock, cold start or away ≥ 60 s) is a small pure function in `src/rules/` with a unit test.

### Hide balances

- When on, every peso amount Kepler shows becomes `₱••••`. That covers today's number, Account balances, Budget totals and limits, Entry amounts in lists, and amounts inside Alerts and messages.
- **Exception: text boxes the user types into stay visible** (the Add/Edit amount, Account starting balance, budget and limit inputs). You can't edit a number you can't see.
- `entry.tsx`, `budget.tsx` and `accounts/edit.tsx` reuse `formatAmount(x).slice(1)` to pre-fill text boxes. Those must stay unmasked (see the exception above).
- One place does the masking. `formatAmount` lives in `src/rules/money.ts` and is pure, so the builder picks how the hide flag reaches it. Either way the masking text should be one constant, and it gets a unit test.
- Accessibility: a masked amount's screen-reader label says "hidden" rather than reading dots.

### Docs

- `docs/vision.md`: add a "Preferences (2026-12-04)" entry under Decided, pointing here. Under the backend open question about talking to the backend safely, note that login is wanted for friends later.
- The "dark only" wording in the `src/theme.ts` header comment and in `docs/superpowers/specs/2026-11-29-monochrome-redesign-design.md` changes to say there are dark and light looks.

## Testing

- Unit tests (Jest via `npm test`, like `src/rules/*.test.ts`) for: the lock decision, theme resolution (`theme` setting plus the phone scheme gives dark or light), and masked amount formatting.
- Lint and typecheck before every commit.
- One phone check at the end, batched per the usual workflow: switch the look on every tab, turn the lock on and off, background the app for less than and more than 60 s, open the app from the tap-to-log notification while locked, hide balances on every tab, and run first-open setup on a fresh install.

## Left to the builder

- The exact light colour values (under the 4.5:1 rule).
- The style-rebuild pattern for the hook (one pattern, used everywhere).
- How the hide flag reaches `formatAmount`.
- Exactly where "Hi, <name>" sits on Home (decided 2026-12-05: it is Home's title).
- How the work splits into tickets (one commit per ticket, straight to main).
