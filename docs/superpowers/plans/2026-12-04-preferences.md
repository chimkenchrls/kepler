# Preferences Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A More → Preferences screen with name, look (Dark / Light / Match phone), app lock and hide balances, plus a name step in first-open setup.

**Architecture:** One `PrefsProvider` (inside `SQLiteProvider`) reads the four settings once, holds them in React state, and writes them back through setters. Every screen gets its colours and type from `useTheme()` and builds its styles with `useStyles(makeStyles)`, so a look change redraws everything. The rules that need thought (scheme resolution, name cleaning, the lock decision, amount masking) are pure functions with unit tests. `LockGate` covers the app with a `Modal` while it's locked.

**Tech Stack:** Expo SDK 58, React Native 0.88.1, Expo Router, expo-sqlite, `expo-local-authentication` (new, included in Expo Go), Jest (`jest-expo`).

**Spec:** `docs/superpowers/specs/2026-12-04-preferences-design.md`. Read it first. It holds the reasons, the mockup and the copy.

## Global Constraints

- Settings keys and values: `name` (trimmed, 1–30 characters), `theme` (`dark` | `light` | `system`, missing = `dark`), `app_lock` (`on` | `off`, missing = off), `hide_balances` (`on` | `off`, missing = off).
- Hidden amount text is exactly `₱••••`. The lock grace is exactly 60 seconds.
- No new dependency except `expo-local-authentication`, installed with `npx expo install expo-local-authentication`.
- Text colours keep at least 4.5:1 contrast in both looks.
- Read the SDK 58 docs before touching an Expo API (`https://docs.expo.dev/versions/v58.0.0/`). Follow the installed types.
- Before each commit, all of these pass: `npx tsc --noEmit`, `npx expo lint` (0 warnings), `npx jest`, `npx expo-doctor`, `npx expo export --platform android`. Check that no key or credential file is staged.
- Before Task 1, create one GitHub issue per task (`docs/agents/issue-tracker.md`, label `ready-for-agent`). Each task is one commit straight to `main`, ending with `Closes #<issue>`, with **no** Claude attribution line. Push, then wait for CI with `gh run watch`.

## Review Focus

1. **A Backup with `app_lock = on` restored on a phone with no screen lock** must not lock the user out. Test in Task 1 (`shouldLock` with `hasScreenLock: false`).
2. **Coming back after exactly 60 s versus 59 s.** At 60 s or more it locks, at 59 s it doesn't. Test in Task 1.
3. **Signs and several amounts in one message** (`−₱1,250.50`, `+₱40`, two amounts in one alert) are fully masked, so no sign leaks. Test in Task 4.
4. **A name that's all spaces, or longer than 30 characters.** Blank clears the name, and a long one is cut to 30. Test in Task 1.
5. **`theme = system` while the phone reports no scheme, or a stored value that's garbage**, falls back to dark. Test in Task 1.

---

### Task 1: Preference rules, `PrefsProvider` and themed root

**Files:**
- Create: `src/rules/prefs.ts`, `src/rules/prefs.test.ts`, `src/prefs.tsx`, `src/theme.test.ts`
- Modify: `src/theme.ts`, `src/db/settings.ts` (`SettingKey`), `src/app/_layout.tsx`, `app.json`, `src/app/(tabs)/more/backup.tsx`

**Interfaces:**
- Produces in `src/rules/prefs.ts`:
  - `type ThemeSetting = 'dark' | 'light' | 'system'`
  - `type Scheme = 'dark' | 'light'`
  - `resolveScheme(setting: string | null, phone: 'light' | 'dark' | null | undefined): Scheme`
  - `cleanName(text: string): string | null`
  - `LOCK_GRACE_MS = 60_000`
  - `shouldLock(s: { lockOn: boolean; hasScreenLock: boolean; coldStart: boolean; awayMs: number }): boolean`
- Produces in `src/theme.ts`: `type Palette` (the keys of today's `colors`), `type Theme = { scheme: Scheme; colors: Palette; type: TypeScale; heroBackground: string; shadow: string }`, and `THEMES: Record<Scheme, Theme>`, built once. Keep `fonts`, `radii` and `space` as they are. **Keep the old static `colors`, `type`, `heroBackground` and `shadow` exports for now, equal to `THEMES.dark`'s**, so the other 22 files still compile. Task 2 removes them.
- Produces in `src/prefs.tsx`:
  - `PrefsProvider({ children })`
  - `usePrefs(): { name: string | null; themeSetting: ThemeSetting; hideBalances: boolean; appLock: boolean; setName(text: string): Promise<void>; setThemeSetting(t: ThemeSetting): Promise<void>; setHideBalances(on: boolean): Promise<void>; setAppLock(on: boolean): Promise<void>; reload(): Promise<void> }`
  - `useTheme(): Theme`
  - `useStyles<T>(make: (t: Theme) => T): T`, a `useMemo` keyed on the theme. `make` is a module-level function, so its identity never changes.

- [ ] **Step 1: Write the failing tests in `src/rules/prefs.test.ts`**

```ts
test('resolveScheme', () => {
  expect(resolveScheme(null, 'light')).toBe('dark');        // missing → dark, whatever the phone says
  expect(resolveScheme('light', 'dark')).toBe('light');
  expect(resolveScheme('system', 'light')).toBe('light');
  expect(resolveScheme('system', null)).toBe('dark');
  expect(resolveScheme('system', undefined)).toBe('dark');
  expect(resolveScheme('purple', 'light')).toBe('dark');    // garbage → dark
});
test('cleanName', () => {
  expect(cleanName('  Charles ')).toBe('Charles');
  expect(cleanName('   ')).toBeNull();
  expect(cleanName('')).toBeNull();
  expect(cleanName('x'.repeat(31))).toBe('x'.repeat(30));
});
test('shouldLock', () => {
  const on = { lockOn: true, hasScreenLock: true, coldStart: false, awayMs: 0 };
  expect(shouldLock({ ...on, coldStart: true })).toBe(true);
  expect(shouldLock({ ...on, awayMs: 60_000 })).toBe(true);
  expect(shouldLock({ ...on, awayMs: 59_999 })).toBe(false);
  expect(shouldLock({ ...on, coldStart: true, hasScreenLock: false })).toBe(false); // restored on a phone with no lock
  expect(shouldLock({ ...on, coldStart: true, lockOn: false })).toBe(false);
});
```

- [ ] **Step 2: Run `npx jest src/rules/prefs.test.ts`.** Expected: FAIL, the module isn't found.
- [ ] **Step 3: Implement `src/rules/prefs.ts`** with the signatures above.
- [ ] **Step 4: Run `npx jest src/rules/prefs.test.ts`.** Expected: PASS.
- [ ] **Step 5: Write `src/theme.test.ts`.** For each scheme in `THEMES`, check that `colors.text`, `colors.muted` and `colors.danger` each have a contrast ratio of at least 4.5 against both `colors.bg` and `colors.surface`. Put a small WCAG relative-luminance helper for `#RRGGBB` inside the test file. Run it. Expected: FAIL, `THEMES` isn't exported.
- [ ] **Step 6: Build `THEMES` in `src/theme.ts`.** Dark uses today's values, unchanged. Light follows the spec's "Light palette" rules (exact values are your call). `type` and the hero gradient come from one `makeTheme(scheme)` so they pick up the palette. Update the header comment from "Dark only" to "Dark and light looks". Run `npx jest src/theme.test.ts`. Expected: PASS.
- [ ] **Step 7: Add `'name' | 'theme' | 'app_lock' | 'hide_balances'` to `SettingKey`, and write `src/prefs.tsx`.**
  - The provider reads the four settings with `getSetting`, holds them in state, and renders `null` until they're read (a failed read uses the defaults).
  - Once read, it calls `SplashScreen.hide()`.
  - Each setter writes with `setSetting` and updates state. `setName` stores `cleanName(text) ?? ''`, and an empty stored name reads as `null`.
  - `reload()` re-reads all four.
  - An effect calls `Appearance.setColorScheme(themeSetting === 'system' ? 'unspecified' : themeSetting)`. `useTheme()` returns `THEMES[resolveScheme(themeSetting, useColorScheme())]`.
- [ ] **Step 8: Rework `src/app/_layout.tsx`.**
  - Remove the fonts-loaded `SplashScreen.hide()` effect. The provider now hides the splash.
  - Order the tree as `SQLiteProvider` → `PrefsProvider` → a small inner component that uses `useTheme()` to give the expo-router `ThemeProvider` its value (`DarkTheme` or `DefaultTheme` plus Kepler's colours), the `StatusBar` style (`light` on dark, `dark` on light), the Stack `contentStyle`, and an effect calling `SystemUI.setBackgroundColorAsync(colors.bg)`.
  - The module-scope `SystemUI` call stays dark, to match the splash.
- [ ] **Step 9: In `app.json`, set `"userInterfaceStyle": "automatic"`.** In `backup.tsx`, call `await reload()` (from `usePrefs`) right after `restoreBackup(db, backup)` succeeds.
- [ ] **Step 10: Run every Global Constraints check.** The app looks exactly as before, because missing `theme` means dark. Commit as "Preference rules and theme provider". Push and watch CI.

---

### Task 2: Every screen draws from `useTheme`

**Files:**
- Modify: every file that imports `colors`, `type`, `heroBackground` or `shadow` from `src/theme.ts`. Today that's the 22 files under `src/app/` and `src/components/` other than `_layout.tsx` (find them with `grep -rlE "from '(\.\./)+theme'" src`). Also `src/theme.ts` itself and `docs/superpowers/specs/2026-11-29-monochrome-redesign-design.md`.

**Interfaces:**
- Consumes: `useTheme`, `useStyles` and `Theme` from Task 1.
- The one pattern, everywhere: `const makeStyles = (t: Theme) => StyleSheet.create({...})` at module level. Inside each component that uses styles, `const styles = useStyles(makeStyles)`. Inline uses (`type.body`, `colors.muted`) read `const t = useTheme()` and become `t.type.body` and `t.colors.muted`. A sub-component in the same file calls the hooks itself.

- [ ] **Step 1:** Convert every file. The `BlurView`s in `TabBar.tsx` and `Screen.tsx` take `tint={t.scheme}` in place of the hard-coded `"dark"`.
- [ ] **Step 2:** Delete the static `colors`, `type`, `heroBackground` and `shadow` exports from `src/theme.ts`. Run `npx tsc --noEmit`. Expected: clean. Run `grep -rnE "\b(colors|type|heroBackground|shadow)\b.*from '(\.\./)+theme'" src`. Expected: no output.
- [ ] **Step 3:** In the monochrome redesign spec, change the "dark only" wording to say there are dark and light looks, chosen in More → Preferences (see the preferences spec).
- [ ] **Step 4:** Run every Global Constraints check. Commit as "Screens follow the theme". Push and watch CI.

---

### Task 3: Preferences screen (name, look), setup name step, Home greeting

**Files:**
- Create: `src/app/(tabs)/more/preferences.tsx`
- Modify: `src/app/(tabs)/more/index.tsx` (`LINKS`), `src/app/(tabs)/more/_layout.tsx` (only if it lists its screens), `src/app/setup.tsx`, `src/app/(tabs)/index.tsx`

**Interfaces:**
- Consumes: `usePrefs`, `useTheme`, `useStyles` (Task 1). House components `Label`, `Input`, `Pill` (`components/ui`) and `Chip`.
- Produces: the route `/more/preferences`. Tasks 4 and 5 add rows 03 and 04 to it.

- [ ] **Step 1:** Add `{ title: 'Preferences', hint: 'Name, look, app lock, hide balances', href: '/more/preferences' }` as the **first** item in More's `LINKS`.
- [ ] **Step 2:** Create the Preferences screen. Header `{ title: 'Preferences', back: 'MORE' }`, laid out like `reminder.tsx`.
  - **01 Name:** an `Input` with `maxLength={30}`, local state starting from `prefs.name ?? ''`, saved with `setName` on blur and on submit.
  - **02 Look:** `Chip`s "Dark", "Light" and "Match phone", mapped to `dark`, `light` and `system` through `setThemeSetting`.
- [ ] **Step 3:** Setup gets a new step 0, "What should we call you?".
  - It has an `Input` (`maxLength={30}`, `autoFocus`) and a "Next" `Pill` that calls `setName(text)` and moves on.
  - The old steps 0–2 become 1–3, the label becomes `Step ${step + 1} of 4`, and `skip` becomes `step < 3 ? next : finish`.
  - The "Restore a Backup" link stays on step 0. The step-1 copy "You can change this later in More → Today's number." stays.
- [ ] **Step 4:** On Home, when `prefs.name` is set, the first child of the screen content is `<Text style={t.type.bodySmall}>{`Hi, ${name}`}</Text>`. The header title stays "Today".
- [ ] **Step 5:** Run every Global Constraints check. Commit as "Preferences: name and look". Push and watch CI.

---

### Task 4: Hide balances

**Files:**
- Modify: `src/rules/money.ts`, `src/rules/money.test.ts`, `src/prefs.tsx`, `src/app/(tabs)/more/preferences.tsx`, and every screen that shows an amount: `src/app/(tabs)/index.tsx`, `src/app/(tabs)/budget.tsx`, `src/app/(tabs)/more/accounts.tsx`, `src/app/(tabs)/more/categories.tsx`, `src/app/entry.tsx`, `src/components/EntryItem.tsx`, `src/components/Screen.tsx` (alert text), plus the screens that display rule messages containing amounts (`src/app/accounts/edit.tsx`, `src/app/categories/edit.tsx`).

**Interfaces:**
- Produces in `src/rules/money.ts`: `HIDDEN_AMOUNT = '₱••••'` and `maskAmounts(text: string): string`. Every `[+−-]?₱` amount in the text becomes `HIDDEN_AMOUNT`.
- Produces in `src/prefs.tsx`: `useAmounts(): { amount(centavos: number): string; text(s: string): string; label(centavos: number): string }`. When hidden: `amount` returns `HIDDEN_AMOUNT`, `text` returns `maskAmounts(s)`, and `label` returns `'amount hidden'`. Otherwise `amount` and `label` return `formatAmount`, and `text` returns `s` unchanged.

- [ ] **Step 1: Add the failing tests to `src/rules/money.test.ts`**

```ts
test('maskAmounts hides every amount and its sign', () => {
  expect(maskAmounts('−₱1,250.50')).toBe('₱••••');
  expect(maskAmounts('+₱40')).toBe('₱••••');
  expect(maskAmounts('Food is ₱200 over its limit. Only ₱1,000 room left.'))
    .toBe('Food is ₱•••• over its limit. Only ₱•••• room left.');
  expect(maskAmounts('No amounts here')).toBe('No amounts here');
});
```

- [ ] **Step 2: Run `npx jest src/rules/money.test.ts`.** Expected: FAIL.
- [ ] **Step 3: Implement `HIDDEN_AMOUNT` and `maskAmounts`.** Run the test again. Expected: PASS.
- [ ] **Step 4: Add `useAmounts` to `src/prefs.tsx`, and add row 04 (numbered 04 even though row 03 comes in Task 5) "Hide balances" (On/Off `Chip`s, note "Shows ₱•••• instead of amounts.") to Preferences.**
- [ ] **Step 5: Switch the screens over.**
  - Every `formatAmount(...)` in a `.tsx` that shows on screen becomes `amount(...)`.
  - Every displayed string that can hold an amount (alert text, rule errors, refusals and saved toasts) goes through `text(...)`.
  - The `accessibilityLabel` in `more/accounts.tsx` uses `label(...)`.
  - The big standalone amounts (Home's today's number, money and total; Budget's left; Accounts' total) get `accessibilityLabel={label(x)}`.
  - **Leave these unmasked:** the three `formatAmount(x).slice(1)` pre-fills (`entry.tsx`, `budget.tsx`, `accounts/edit.tsx`) and Add's "Save ₱…" pill, which echoes the box being typed into.
- [ ] **Step 6: Run `grep -rn "formatAmount" src --include='*.tsx'`.** Expected: only the imports, the three `.slice(1)` pre-fills and the Save pill.
- [ ] **Step 7: Run every Global Constraints check.** Commit as "Hide balances". Push and watch CI.

---

### Task 5: App lock

**Files:**
- Create: `src/components/LockGate.tsx`
- Modify: `package.json` (via `npx expo install expo-local-authentication`), `app.json` (plugin `["expo-local-authentication", { "faceIDPermission": "Allow Kepler to use Face ID to unlock." }]`), `src/app/_layout.tsx`, `src/notifications/useNotifications.ts`, `src/app/(tabs)/more/preferences.tsx`, `docs/vision.md`

**Interfaces:**
- Consumes: `shouldLock` and `LOCK_GRACE_MS` (Task 1), and `usePrefs().appLock` / `setAppLock`.
- Produces: `LockGate({ children })` and `useLocked(): boolean` from `src/components/LockGate.tsx`.

- [ ] **Step 1: Install `expo-local-authentication` and add the `app.json` plugin.** Read `https://docs.expo.dev/versions/v58.0.0/sdk/local-authentication/`. "Has a screen lock" means `getEnrolledLevelAsync()` returns something other than `SecurityLevel.NONE`.
- [ ] **Step 2: Write `LockGate`. It sits inside the inner themed component from Task 1 and wraps the `Stack`.**
  - Its state starts as `locked = appLock`, so nothing shows before the first check. On mount (cold start) it applies `shouldLock` with `coldStart: true`.
  - With `AppState` it records when the app went to `background`. On `active` it applies `shouldLock` with `awayMs`.
  - While locked it renders a `Modal` (`visible`, not transparent, `statusBarTranslucent`, `navigationBarTranslucent`, `onRequestClose` does nothing) holding `Logo`, "Kepler is locked" and an "Unlock" `Pill`.
  - Each time the cover appears it calls `authenticateAsync({ promptMessage: 'Unlock Kepler' })`, and again when the pill is tapped. Success unlocks.
- [ ] **Step 3: In `useNotifications`, hold a tapped `url` in a ref while `useLocked()` is true, and push it once that turns false.** The existing redirect and clear behaviour stays the same.
- [ ] **Step 4: Add Preferences row 03 "App lock".**
  - On mount, read the screen-lock level. With none, the Chips are disabled and the note reads "Set a screen lock on your phone first."
  - Otherwise the note reads "Uses your phone's fingerprint or screen lock."
  - **On** saves only after one successful `authenticateAsync`. **Off** saves at once.
- [ ] **Step 5: In `docs/vision.md`, add a "Preferences (2026-12-04)" entry under Decided.** Give it one sentence per preference and point it to the spec. Under "How does the app talk to the backend safely without login?", add: "Login is wanted later, so friends can use Kepler and open it on other devices."
- [ ] **Step 6: Run every Global Constraints check.** Commit as "App lock". Push and watch CI.

---

## Check on the phone (after all tasks)

1. Look: switch Dark, Light and Match phone on every tab. Change the phone's own setting while on Match phone. The date picker and fingerprint prompt follow Kepler's look. No flash on opening.
2. App lock: turn it on (the fingerprint is asked once). Leave the app for under 60 s and it doesn't lock; over 60 s and it does. Cancel the prompt, then tap Unlock. Close and reopen the app.
3. While locked, tap the "Tap to log" notification. It needs a development build, per Expo Go's channel bug. Add opens only after unlocking.
4. Hide balances: every tab, the Alerts card and Add's account chips show `₱••••`. Editing an entry still shows its amount in the box.
5. Fresh install: setup shows 4 steps. Name → Home says "Hi, …". Restore a Backup and its look, lock and hide settings take effect without a restart.
