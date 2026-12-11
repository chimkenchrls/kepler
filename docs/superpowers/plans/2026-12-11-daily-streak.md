# Daily Streak Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a streak on Home that counts days with something logged (or "I spent nothing today"), with a daily celebration, outfits for Orbi and a planet every 7 days.

**Architecture:** pure rules in `src/rules/streak.ts` work everything out from the Entries' dates plus a saved list of no-spend days. `src/db/streak.ts` loads them and decides what's new to celebrate. Home shows a card and a Modal; a new `/streak` screen shows the prizes. `Orbi` draws the worn outfit itself, read from preferences.

**Tech Stack:** what's installed already: Expo SDK 58, Expo Router, expo-sqlite, reanimated, react-native-svg, expo-haptics, jest with test-renderer.

**Spec:** `docs/superpowers/specs/2026-12-11-daily-streak-design.md` (copy its words exactly)

**Mockup:** `/mnt/myfiles/heavy-data/kepler/.superpowers/brainstorm/12758-1796985088/content/streak.html` (local only; phones A, "The Streak screen" and "Finding a planet" are the look)

## Global Constraints

- Read `CLAUDE.md` and `AGENTS.md` first. Expo APIs: check https://docs.expo.dev/versions/v58.0.0/, not memory.
- No new dependency. No migration: new data goes in `settings`.
- Dates are `YYYY-MM-DD` local text; use `today()`, `addDays()` and `toLocalDate()` from `src/rules/dates.ts`.
- Dark and Light looks from theme tokens only (Orbi's outfits keep fixed colours, like Orbi's body). Monochrome.
- Remove animations (`useReducedMotion`), TalkBack, large text and a 320 dp wide screen must work.
- No guilt: no sad Orbi or scolding words for a broken streak.
- Work on branch `streak`. Commits credit the user only: no Claude co-author or "Generated with" lines.
- Before each commit: `npx tsc --noEmit`, `npx expo lint` and `npm test` all pass.

## Review Focus

- Home left open past midnight: "I spent nothing today" must credit the real today, not the day Home loaded (Task 4).
- Restoring an old Backup with no streak settings: prizes are added quietly, with no card for each (Task 2).
- The phone's date moved back, or a future-dated Entry: later dates are ignored (Task 1).
- A damaged saved value: treated as empty, and Home still opens (Task 2).
- Something covers Home (intro, lock, tour, a notification opening Add): the celebration waits, without using up its 1.7 seconds (Task 4).

---

### Task 1: The streak rules

**Files:** create `src/rules/streak.ts`, `src/rules/streak.test.ts`.

**Interfaces (produces):**

```ts
export type Streak = { days: number; todayCounts: boolean; longest: number; planets: number };
/** dates: any order, repeats allowed, later than today ignored. planets: the sum of floor(run length / 7) over every run. */
export function streakOf(dates: string[], today: string): Streak;
export type WeekDay = { letter: string; state: 'on' | 'today' | 'off' }; // today: not counted yet
export function weekOf(dates: string[], today: string): WeekDay[];        // Monday to Sunday: M T W T F S S
export function streakLabel(days: number): string;
export type Outfit = 'party' | 'salakot' | 'shades' | 'helmet' | 'crown';
export const OUTFITS: { key: Outfit; name: string; won: string; days: number }[]; // the spec's five, in order
export function wonOutfits(best: number): Outfit[];
export const PLANETS: { name: string; fact: string }[];                  // the spec's twelve, in order
export function nextPrize(days: number, planets: number, best: number): string | null;
```

`won` is how the celebration names it: `a party hat`, `a salakot`, `sunglasses`, `an astronaut helmet`, `a crown`.

- [ ] **Step 1:** branch `streak`, and commit the spec and this plan (`Daily streak: design and plan`).
- [ ] **Step 2:** write the failing tests. `run(end, n)` is a test helper: the n dates ending on `end`.

```ts
const T = '2026-12-11'; // a Friday
expect(streakOf([], T)).toEqual({ days: 0, todayCounts: false, longest: 0, planets: 0 });
expect(streakOf(run('2026-12-10', 18), T)).toEqual({ days: 18, todayCounts: false, longest: 18, planets: 2 });
expect(streakOf(run(T, 19), T)).toMatchObject({ days: 19, todayCounts: true });
expect(streakOf(run('2026-12-09', 5), T)).toMatchObject({ days: 0, longest: 5 });               // yesterday missed
expect(streakOf([...run('2026-11-30', 7), ...run(T, 8)], T)).toMatchObject({ days: 8, longest: 8, planets: 2 }); // two runs, gap between
expect(streakOf([...run('2026-12-03', 6), ...run(T, 7), '2026-12-04'], T)).toMatchObject({ days: 14, planets: 2 }); // gap repaired
expect(streakOf(run('2027-01-01', 3), '2027-01-01').days).toBe(3);                               // year end
expect(streakOf([T, T, '2026-12-12', '2026-12-10'], T)).toMatchObject({ days: 2, longest: 2 });  // repeats and the future
expect(weekOf(run('2026-12-10', 18), T).map((d) => d.state)).toEqual(['on', 'on', 'on', 'on', 'today', 'off', 'off']);
expect(weekOf([T], T)[4].state).toBe('on');
expect(weekOf([], '2026-12-13')[6].state).toBe('today');                                         // a Sunday ends its week
expect([0, 1, 18].map(streakLabel)).toEqual(['Start a streak today', '1 day', '18 days']);
expect(wonOutfits(2)).toEqual([]);
expect(wonOutfits(14)).toEqual(['party', 'salakot', 'shades']);
expect(PLANETS).toHaveLength(12);
expect(nextPrize(0, 0, 0)).toBe('PLANET IN 7 DAYS');
expect(nextPrize(18, 2, 18)).toBe('PLANET IN 3 DAYS');
expect(nextPrize(20, 2, 20)).toBe('PLANET IN 1 DAY');
expect(nextPrize(84, 12, 84)).toBe('CROWN IN 16 DAYS');  // no planets left
expect(nextPrize(100, 12, 100)).toBeNull();
```

- [ ] **Step 3:** `npx jest src/rules/streak.test.ts` fails (no module). Implement; it passes.
- [ ] **Step 4:** commit `Streak: rules`.

### Task 2: Loading it, and what's new

**Files:** create `src/db/streak.ts`, `src/db/streak.test.ts`; modify `src/db/settings.ts` (new keys `no_spend_days`, `streak_best`, `planets`, `streak_cheered`, `outfit`).

**Interfaces:**
- Consumes: Task 1.
- Produces:

```ts
export type StreakState = Streak & { best: number; week: WeekDay[] }; // planets and best: never below what's saved; planets at most 12
export function loadStreak(db: SQLiteDatabase, today: string): Promise<StreakState>;     // only reads
/** wear: what Orbi puts on now. outfit: the one to announce. planet: the one to show, an index into PLANETS. */
export type News = { days: number; cheer: boolean; wear: Outfit | null; outfit: Outfit | null; planet: number | null };
export function takeNews(db: SQLiteDatabase, today: string): Promise<News | null>;       // saves first, then returns; null when nothing is new
export function spendNothing(db: SQLiteDatabase, today: string): Promise<void>;          // safe to call twice
```

Settings: `no_spend_days` is a JSON array of dates; `streak_best` and `planets` are numbers as text; `streak_cheered` is a date; `outfit` is an `Outfit` or `none`. Dates come from `SELECT DISTINCT date FROM entries`.

`takeNews`:
- `cheer` is true when today counts and `streak_cheered` isn't today; it then saves today.
- `wear` and `outfit` are the newest outfit that the new best wins and the saved best didn't; `planet` is the newest index when planets went up.
- No `streak_best` saved yet (first run, or an old Backup): save best and planets; `wear` is the newest won outfit, but `outfit` and `planet` stay null, so past prizes arrive quietly.
- Not cheering, nothing to wear and no planet: null. An outfit or planet can come without a cheer (a repaired streak).

- [ ] **Step 1:** write the failing tests, with `./settings` mocked by a Map as in `src/db/update.test.ts` and `db.getAllAsync` returning the dates:
  - `loadStreak`: merges no-spend days with Entry dates; saved best 30 and planets 4 survive having no Entries; `planets` is never over 12.
  - `loadStreak` with `no_spend_days` set to `junk`, `{}` or `[1,"x"]`, and `streak_best` set to `abc`: same as nothing saved, no throw.
  - `spendNothing` twice on one day saves that date once; it recovers from a junk list.
  - `takeNews` first run with 18 days up to yesterday: `{ days: 18, cheer: false, wear: 'shades', outfit: null, planet: null }`, saves best 18 and planets 2; the next call is null.
  - `takeNews` first run on an empty app: null, saves 0 and 0.
  - From 6 days saved, today makes 7: `{ days: 7, cheer: true, wear: 'salakot', outfit: 'salakot', planet: 0 }`; calling again is null.
  - Saved best 20 and planets 2, streak now 1: only `cheer`.
  - Planets jump from 0 to 2 (repaired): `planet` is 1.
- [ ] **Step 2:** see them fail, implement, see them pass.
- [ ] **Step 3:** commit `Streak: loading and what's new`.

### Task 3: Orbi's outfits

**Files:** modify `src/prefs.tsx`, `src/components/Orbi.tsx`, `src/components/Orbi.test.tsx`, and the `../prefs` mocks in `Tour.test.tsx` and `OrbiAsk.test.tsx`; create `src/components/outfits.tsx`.

**Interfaces (produces):**
- `usePrefs()` gains `outfit: Outfit | null` and `setOutfit(o: Outfit | null): Promise<void>` (saved as the key or `none`; an unknown value reads as null).
- `Orbi` gains `outfit?: Outfit | null`. Left out, it wears `usePrefs().outfit`; `null` wears nothing. Under 32 points it never wears one.
- `outfits.tsx`: `export function OutfitArt({ outfit }: { outfit: Outfit }): ReactElement`, the SVG shapes.

- [ ] **Step 1:** extend `Orbi.test.tsx` (mock `usePrefs: () => ({ outfit: 'crown' })`): every mood × every outfit renders; size 24 has the same JSON as `outfit={null}`; size 120 with no prop differs from `outfit={null}`. See it fail.
- [ ] **Step 2:** copy the five shapes from the mockup's `WEAR` object. Draw them after the face and before the front of the ring, so the ring passes in front, as in the mockup.
- [ ] **Step 3:** hats reach above Orbi's 200 × 200 box and Android clips there, so for party, salakot and helmet use `viewBox="-15 -30 230 230"`. Check each reads in the Light look; outline it as Orbi's body is if not.
- [ ] **Step 4:** tests pass; commit `Orbi's outfits`.

### Task 4: The streak on Home, and the celebration

**Files:** create `src/components/StreakCard.tsx` + test, `src/components/Celebration.tsx` + test; modify `src/app/(tabs)/index.tsx`, `src/app/(tabs)/_layout.tsx`, `src/components/TabBar.tsx` (context), `src/components/LockGate.tsx`.

**Interfaces:**
- Consumes: `loadStreak`, `takeNews`, `spendNothing`, `streakLabel`, `nextPrize`, `setOutfit`.
- Produces:

```ts
export function StreakCard(props: { streak: StreakState; onSpentNothing: () => void }): ReactElement; // opens '/streak' itself
export function Celebration(props: { news: News; visible: boolean; onDone: () => void }): ReactElement;
// LockGate.tsx: true while locked or while the intro plays. useLocked stays as it is (notification taps use it).
export function useCovered(): boolean;
// TabBarContext gains: touring: boolean
```

- [ ] **Step 1:** failing `StreakCard` tests: 18 days, today not counted shows `18 days`, `PLANET IN 3 DAYS` and the button; today counted shows `Done for today` and no button; 0 days shows `Start a streak today`; pressing the button calls `onSpentNothing` and doesn't open `/streak`; pressing the top part does.
- [ ] **Step 2:** build it as a `Surface`, not a `Tile`: a Pressable holding the flame (lucide `Flame`), label, tag and week, then, outside that Pressable and under it, the outline `Pill`. A button inside a button can't be reached with TalkBack. The Pressable's label says the streak and whether today counts.
- [ ] **Step 3:** failing `Celebration` tests (fake timers):
  - visible, cheer: shows `19 days!` and `See you tomorrow.`; `onDone` after 1700 ms; a tap ends it sooner; `onDone` runs once.
  - 1 day shows `1 day!`; outfit `salakot` shows `Orbi got a salakot!` in place of `See you tomorrow.`.
  - outfit without cheer: shows `Orbi got sunglasses!` only, no day count.
  - `visible={false}`: nothing showing and the timer isn't running; turning visible starts the full 1700 ms.
- [ ] **Step 4:** build it as a transparent fading `Modal`, like the alerts in `Screen.tsx`: a celebrating `Orbi` at 130 wearing the new outfit if there is one, popping in (no movement under Remove animations), and the words, announced with `AccessibilityInfo.announceForAccessibility`. Android's Back ends it. With no cheer and no outfit it shows nothing and calls `onDone` at once; Task 6 adds the planet card.
- [ ] **Step 5:** Home. Load the streak with the rest and show `StreakCard` under `OrbiCard`. After each load call `takeNews`; if not null, keep it in state, and call `setOutfit` if it has something to `wear`. A failed `takeNews` is ignored. Reload's null never clears news still waiting.
  - Visible when Home is focused, its tiles are showing, and not `tourDue`, `touring` or `useCovered()`. Not visible only hides it; `onDone` clears it.
  - The button: the Confirm haptic as in `src/app/entry.tsx`, then `spendNothing(db, today())` with `today()` read at the tap, then reload.
- [ ] **Step 6:** all checks pass; commit `Streak on Home`.

### Task 5: The Streak screen

**Files:** create `src/app/streak.tsx`, `src/components/Wardrobe.tsx` + test; modify `src/app/_layout.tsx` (a `streak` Stack.Screen with no header).

**Interfaces:**
- Consumes: `loadStreak`, `streakLabel`, `OUTFITS`, `wonOutfits`, `usePrefs().outfit`, `setOutfit`.
- Produces: `Wardrobe({ best }: { best: number })`.

- [ ] **Step 1:** failing `Wardrobe` tests at best 18, wearing shades: party, salakot and shades are buttons, helmet and crown are disabled and read `30 DAYS` and `100 DAYS`; shades reads `WEARING`, the others `YOURS`; tapping salakot calls `setOutfit('salakot')`; tapping shades calls `setOutfit(null)`.
- [ ] **Step 2:** build it: label `Orbi's outfits`, three to a row, each a still `Orbi` at 60 in that outfit, its name and status. TalkBack hears name, status and selected.
- [ ] **Step 3:** the screen: `Screen` header title `streakLabel(days)`, back `HOME`, loading with `useReload` and `useLoaded`/`Loading` like `src/app/spending/index.tsx`; then `Wardrobe`.
- [ ] **Step 4:** checks pass; commit `Streak screen`.

### Task 6: Planets

**Files:** create `src/components/Planet.tsx`, `src/components/SolarSystem.tsx`, `src/components/planets.test.tsx`; modify `src/rules/streak.ts` + test, `src/components/Celebration.tsx` + test, `src/app/streak.tsx`.

**Interfaces (produces):**

```ts
// rules/streak.ts. Orbits from the inside out; a is the half-width (the half-height is 0.78 a). Two planets to an orbit.
export function systemLayout(planets: number): { orbits: { a: number; dashed: boolean }[]; places: { orbit: number; phase: number }[] };
export function PlanetArt({ index }: { index: number }): ReactElement; // SVG shapes centred on 0,0, at most 18 in radius
export function Planet({ index, size }: { index: number; size: number }): ReactElement; // on its own Svg
export function SolarSystem({ planets }: { planets: number }): ReactElement;
```

`systemLayout`: `k = min(6, floor(n / 2) + 1)` orbits; `a` is 90 when `k` is 1, else `50 + 82 · j / (k − 1)`. Planet `i` sits on orbit `floor(i / 2)` at phase `π · (i % 2) + 2.4 · floor(i / 2)`. An orbit with no planet is dashed.

- [ ] **Step 1:** failing tests for `systemLayout`: 0 → one dashed orbit at 90, no places; 2 → orbits 50 solid and 132 dashed; 3 → both solid; 12 → six solid orbits, 12 places, none sharing both orbit and phase. Implement.
- [ ] **Step 2:** check every planet fact on its linked NASA page in the spec. Fix wrong ones in `PLANETS` and the spec, and list the changes in your report.
- [ ] **Step 3:** twelve grey planets, each told apart at 42 points by size, tone and marking (bands, craters, stripes, cracks, clouds; Kepler-16b has a ring, and two suns on its card). Follow the mockup's `planet()`. Visible in both looks.
- [ ] **Step 4:** `SolarSystem`: a tile about 250 tall, `viewBox="-150 -120 300 240"`, sun radius 17, everything tilted −24° with the planets at scale 0.6. One reanimated clock moves every planet a whole number of laps per loop (inner orbits faster), so it never jumps. Still under Remove animations. Label `1 planet found` / `2 planets found`; at 0, `No planets yet`. Test: 0, 1 and 12 render.
- [ ] **Step 5:** the Streak screen gets, above the wardrobe, `SolarSystem` and a `Your planets` list: each found planet with name and fact, then `Next planet` / `In 3 days` (`In 1 day`), which goes after the twelfth.
- [ ] **Step 6:** `Celebration`: after the cheer (or straight away without one), news with a planet shows the card: `You discovered a planet`, drawing, name, fact and the solid `Add to my planets`. It stays until the button or Back. Tests: cheer then card then `onDone` once; planet only goes straight to the card; `PLANETS[2]` shows `Kepler-16b`.
- [ ] **Step 7:** checks pass; commit `Streak: planets`.

### Task 7: Words, and the phone test

**Files:** modify `GLOSSARY.md`, `docs/vision.md`, `CLAUDE.md`.

- [ ] **Step 1:** `GLOSSARY.md`: **Streak**, **No-spend day**, **Planet**, **Outfit**, in its style, with words to avoid. `docs/vision.md`: one Decided line linking the spec. `CLAUDE.md`: add it to "Phase 4 so far".
- [ ] **Step 2:** all checks pass; commit `Daily streak: docs`.
- [ ] **Step 3:** with the user, on the phone in the development build (no new build needed: no native code changed), in Dark and Light:
  - Log something: back on Home, Orbi celebrates once, today fills, and it doesn't repeat.
  - On a day with nothing logged, the button does the same.
  - Log on seven days' dates: a planet card, and the planet on the Streak screen.
  - Change Orbi's outfit, close and reopen Kepler: it stays. No hat is cut off.
  - With app lock on, and during the tour: the celebration never covers them.
