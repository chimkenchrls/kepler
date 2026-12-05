# Monochrome redesign

Mockups (approved 2026-11-29): https://claude.ai/artifact/277b7LLqSQpEtu2VRwZyK6. There are five screens: Home, New entry, Budget, Entries and Category icon. The mockups show the look. This document is the source of truth for anything they don't show.

## Why

Phase 1 works, but it looks like a blank template: hard-coded blue, red and greys on white, the system font, and the default icon. Kepler is the user's daily money app and also a portfolio piece, so it should look deliberate. This pulls the "visual style" part of Phase 4 forward. Charts and the other Phase 4 features stay in Phase 4.

## Goals

- **A dark, monochrome look that feels modern:**
  - layered charcoal surfaces (not flat black);
  - hairline borders with a faint lighter top edge;
  - bold, tightly spaced Geist for headings and amounts;
  - Geist Mono for small labels and numbers;
  - no frosted glass (2026-12-05): the top bar is solid page colour with a hairline, and the tab bar a solid `surface` pill. The frosted bars read as grey slabs lighter than the cards, and a scroll-linked fade was tried and dropped;
  - a barely visible film grain.
- **Lines up on a grid:** Home is a bento grid (tiles of different sizes); the other screens are stacks of cards that share the same edges.
- **Small, calm motion:**
  - press states (a slightly brighter border and a small spring scale);
  - the tab highlight slides between tabs;
  - the Category grid expands smoothly.
- **Line icons per Category,** replacing letters, with an icon picker.
- **One source of truth for colours and sizes,** so later changes are one-place edits.

## Non-goals

- Charts, daily-spend bars, trends (Phase 4).
- A light theme in this redesign. It shipped dark only (decided 2026-11-29). Kepler now has dark and light looks, chosen in More → Preferences (see `2026-12-04-preferences-design.md`); the colour tokens live in `src/theme.ts` as one set per look.
- New money features. Every number shown already exists in Phase 1.

## Anti-goals (a failure even if it "works")

- **Layout that jumps:** for example, a tab bar whose icons move when the active tab changes.
- **Over and negative amounts that look like everything else:** red stays the one colour, used only for "over" and negative balances.
- **Slower logging:** ₱40 Transport from Quick log must still take 4 taps (Transport, 4, 0, Done/Save).
- **Text that fails contrast:** grey text must reach 4.5:1 on its surface.

## Constraints

- Android, tested in **Expo Go** (SDK 58, RN 0.88). Every library used must be "Included in Expo Go":
  - `expo-blur` (`~58.0.6`), no longer used since both bars went solid (2026-12-05)
  - `react-native-svg` (`15.16.x`)
  - `react-native-reanimated` (+ `react-native-worklets`)
  - `@expo-google-fonts/geist`, `@expo-google-fonts/geist-mono`
  - `lucide-react-native` (needs `react-native-svg`)
- **Fonts:** load with `useFonts` (works in Expo Go). The `expo-font` config plugin needs a dev build, so don't use it.
- **Blur on Android** (history: nothing uses blur since 2026-12-05):
  - `BlurView` needs `blurMethod="dimezisBlurViewSdk31Plus"` and a `BlurTargetView` wrapping the content behind it (passed through the `blurTarget` ref).
  - Below Android 12 it falls back to a plain see-through tint. That's acceptable.
  - Render the `BlurView` after list content, or its blur won't update.
- **Android nav bar strip:** with 3-button navigation, Android lays a contrast backing behind its buttons (pure white in Light). Only the `expo-navigation-bar` plugin's `enforceContrast: false` turns it off, and that is build-time: do it with the first development build, not in Expo Go.
- **Gradients:** use React Native's own `backgroundImage: 'linear-gradient(...)' / 'radial-gradient(...)'` style; no gradient library.
- **Data safety:** the icon column arrives as **migration 2**.
  - Restore already runs `migrate` on older Backups, so old Backups keep restoring.
  - The Phase 1 testing decision (#9) says migration 2 is when automated database tests start, so this work adds them.

## Approaches

1. **Theme tokens and a few house components, restyling each screen in place (chosen).** A `theme` module holds colours, type, radii and spacing. A handful of shared components (Surface, Tile, Pill, Label, CategoryIcon, TabBar…) carry the look. Screens keep their structure and logic. No styling library.
2. **Adopt a styling library** (NativeWind, Tamagui, Unistyles). This means more dependencies and a new way of writing styles to learn, and some of them need a dev build. It's too much for one user's app with about 10 screens.
3. **Restyle each screen with hard-coded values,** as Phase 1 did. This is quickest at first, but values drift and every later tweak touches every file.

Approach 1 was Claude's call. The user talked about outcomes, not tools.

## Design system

### Colour

| Token | Value | Use |
|---|---|---|
| `bg` | `#09090B` | screen background (with a soft `#18181B` radial glow at the top) |
| `surface` | `#111113` | cards and tiles |
| `raised` | `#18181B` | tiles inside cards, the hero tile's gradient top |
| `track` | `#27272A` | progress tracks, active tab highlight |
| `text` | `#F4F4F5` | primary text; also "selected" fills (white tile, Save pill, selected Category and Account) |
| `muted` | `#A1A1AA` | secondary text, labels (passes 4.5:1 on `surface`) |
| `faint` | `#71717A` | placeholders, the ₱ sign beside a big amount |
| `decor` | `#52525B` | crosshair marks only, never text |
| `line` | `rgba(255,255,255,0.08)` | hairline borders |
| `lineStrong` | `rgba(255,255,255,0.16)` | pressed border |
| `highlight` | `rgba(255,255,255,0.06)` | 1px top-edge "light from above" |
| `danger` | `#F87171` | over and negative only; tinted pill bg `rgba(248,113,113,0.12)` |

No pure `#000` or `#FFF` anywhere.

### Type

- **Geist** 400/500/600/700:
  - headings and big amounts: 600, letter spacing about −0.05em;
  - body: 15–16, 400/500.
- **Geist Mono** 400/500 for:
  - labels: 11, uppercase, tracking 0.08em, not numbered (`TODAY`, not `01 / TODAY`; the numbering was dropped on 2026-12-04 as noise);
  - amounts in lists, with tabular figures.
- **Sizes:**
  - hero amount 64 (Home), 52 (Budget);
  - entry amount 80;
  - screen title 34.

### Shape, space, depth

- **Radii:**
  - hero tile 22;
  - cards and tiles 18–20;
  - small tiles 14;
  - pills and round buttons 999.
- **Spacing:**
  - screen gutter 16;
  - gap between bento tiles 10;
  - tile padding 16 (20 on the hero).
- **Depth:** every surface has a hairline border and a 1px top highlight. There are no drop shadows except under floating elements (the tab bar and the Save pill).
- **Grain:** a small noise PNG repeated across the screen at about 6% opacity, on top of everything and never catching taps.
- **Crosshair marks:** a small `+` in `decor` at the corners of a screen's hero tile.

### Motion

- **Press (Tile, Pill):** the border goes from `line` to `lineStrong`, and the item shrinks about 3 px (0.97 scale at most), on the UI thread with Reanimated: 100 ms in, 150 ms out, strong ease-out. Phones have no hover, and the pointer-following spotlight is dropped.
- **Press (everything else):** rows, chips, grid tiles and icon buttons dim to 60% opacity while pressed, with no animation: they are tapped many times a day (changed 2026-12-04).
- **Haptics:** one Android "confirm" buzz when an Entry is saved or deleted. None on the tab bar or +, which are tapped too often.
- **Durations:** under 300 ms. Springs are critically damped (no bounce). Reanimated obeys the phone's Remove animations setting by default; keep it that way.

## Components

| Component | What it is |
|---|---|
| `Screen` | the background with its glow, the grain overlay and safe areas |
| `TopBar` (was `GlassHeader`) | the top bar, solid `bg` with a hairline under it; the page glow starts below it: a mono breadcrumb (`KEPLER / BUDGET`) and a title, with an optional right side (the month switcher) |
| `Surface` / `Tile` | a card with a hairline border and top highlight; `Tile` is pressable, with the press state |
| `Label` | the mono uppercase label (`CATEGORY`) |
| `Pill` | a pill button. Solid (off-white with dark text and an optional arrow in a dark circle, like `Save ₱40 →`) or outline |
| `MonthSwitcher` | restyled as a small pill with chevrons and the year (the month name is the screen title) |
| `ProgressTrack` | a 4–6 px rounded track with a fill; the fill is red when over |
| `CategoryIcon` | draws a Category's icon from its saved key, or a dot when there's none or the key is unknown |
| `TabBar` | see below |

## Screens

- **Home (bento):**
  - **Header:** the solid top bar with `KEPLER`; the screen title is the greeting "Hi, <name>" (or "Hi there"), with the date on the right (2026-12-05: replaced "Today", which the hero already says).
  - **Hero tile:** `LEFT THIS MONTH`, a "% used" pill, the big amount, a track, then spent and budget in mono. Tapping it opens Budget. With no budget set, the hero says "Set a monthly budget ›".
  - **Two half tiles side by side:**
    - **Limits** (was "Over"; renamed 2026-12-04): each over line, with a red dot, then `N OF M OVER`. When nothing is over: "All 3 on track" ("On track" for one), then each line with its % used, like the Accounts list (up to 4, then `+N MORE`). With no limits set: "No limits set" with a chevron, which opens Budget.
    - **Accounts:** the total and up to 4 Accounts with balances, then "+N more". Tapping it opens Accounts.
    - The Accounts tile replaces the sideways balance strip from #22 (a deliberate spec change).
  - **Quick log:** a 5-tile row, each tile an icon over the full name.
  - **This month:** the last 5 Entries in a card, then "SEE ALL ↗".
- **New / Edit entry:**
  - **Header:** a glass header with a close button.
  - **Kind:** a segmented pill (Expense, Income, Transfer).
  - **Amount:** big, with the `₱` in `faint`.
  - **Category:** a 4-column icon grid (see "Category picker").
  - **Account:** 4-column tiles, each showing the Account's balance. The selected one is a solid tile like the selected Category (changed 2026-12-04: the grey one was easy to miss); its balance uses the other look's grey and red to keep 4.5:1.
  - **Date and Note:** one grouped card.
  - **Save:** a floating solid pill, `Save ₱40 →`, over a fade. It keeps the keyboard-Done-saves behaviour from #22.
  - **Edit mode** adds the outline Delete pill under the form. The Archived lock rules stay as they are.
- **Budget:**
  - **Title:** the month name, with the month-switcher pill.
  - **Hero:** `₱X left` and a **split bar**: one segment per Category limit plus Everything else, each segment as wide as its limit, filled by what it spent, red when over. Under it, budget, spent and % used in mono.
  - **Limit tiles:** each with the name, a status pill (`₱500 OVER` in red, or `₱760 LEFT`), a track and spent/limit.
  - **Actions:** two pills, `Change budget` (outline) and `Add limit →` (solid).
  - The forms open in place, as today, restyled.
- **Entries:**
  - **Title:** the month name, with the switcher.
  - **Days:** each day is a mono header (`TODAY 29.11`) with a hairline running to a crosshair, then one card holding that day's rows.
  - **Rows:** a round icon, the name, the detail, and the amount in mono.
- **Category form:** a preview card (the icon in a white tile next to the name field), then a 6-column grid of the 31 icons. A note says new Categories start with the dot.
- **Not mocked:** More, Accounts list and form, Categories list, Backup. Restyle these with the same components, using the same patterns as the mocked screens.

## Tab bar

- **The bar:** floating, solid `surface` (frosted until 2026-12-05), pill-shaped, 16 from the screen edges and 20 from the bottom.
- **Slots:** 5 **equal fixed slots** (Home, Entries, +, Budget, More). Icons never move.
- **Active tab:** one `track`-coloured circle behind the active icon **slides** to the tapped slot (Reanimated spring, critically damped, about 160 ms; it was 250 ms until 2026-12-04, which trailed the instant screen swap). The icon colour fades from `muted` to `text` in 150 ms, ease-out.
- **The + button** is an off-white circle that never takes the highlight; it opens the add form, as today.
- **Labels:** no visible labels. Each tab has an accessibility label.
- **Build:** a custom `tabBar` for Expo Router's `Tabs`. Keep `backBehavior="firstRoute"`.

## Category icons

- **Storage:**
  - Migration 2 adds `categories.icon TEXT` (nullable).
  - It fills in the default Categories' icons **by their seeded names**, only where the name still matches. A renamed default gets no icon until the user picks one.
  - The value is a short key from a fixed list (`food`, `bus`, `wifi`…), never an icon library's own name, so the library can be swapped later.
- **The fixed list:** 31 keys, the picker mockup's 30 plus salary:
  - food, coffee, basket, bus, car, plane, wifi, phone, receipt, electricity;
  - water, home, send, family, bag, clothes, health, medicine, fitness, games;
  - movies, music, tv, books, school, gift, wallet, salary (briefcase), repairs, fees, other.
  - Separately, `transfer` (two arrows) is not a Category icon; Entries rows use it for Transfers.
- **Seeded defaults:**
  - Expense: Food→food, Transport→bus, Load & Internet→wifi, Bills→receipt, Groceries→basket, Padala→send, Shopping→bag, Health→health, Fun→games, Other→other, Fees→fees.
  - Income: Salary→salary, Gift→gift, Refund→wallet, Other→other.
- **Unknown or missing key:** show the dot.
- **Backup and Restore:** the icon travels with the database. Old Backups upgrade through migration 2 on Restore.

## Category picker (entry form)

- **Collapsed:** the first **7** active Categories of the kind, in the user's order, then a **"More · N"** tile. More has a chevron and an outline only, so it doesn't read as a Category.
- **More** expands the grid in place (animated height). Only More/Less animates: opening the form and switching kind are instant (2026-12-04). The last tile becomes **"Less"**.
- **The picked Category always shows:** if it isn't among the first 7 (for example, preselected from Quick log), it takes the 7th slot.
- **Income** (4 Categories) and any list with 8 or fewer show every Category with no More tile.
- **Spec change:** Categories 8 and up take two taps instead of one (Phase 1 story 26). The user accepted this on 2026-11-29.

## Testing

- **Test-first plain functions:**
  - which Categories the collapsed grid shows (first 7, picked one swapped in, the no-More case);
  - the icon-key lookup and dot fallback;
  - the default-icon mapping by name.
- **Automated migration test:** migration 2 on a database at version 1, covering a renamed default, a user-made Category and an empty database. This needs SQLite in Jest; pick the smallest way that runs in CI.
- **No screen tests,** per #9. Each ticket has phone checks.

## Suggested tickets (in order)

1. **Theme foundation:**
   - tokens, fonts, the `Screen` background, grain and the `GlassHeader`;
   - `Surface`/`Tile`/`Label`/`Pill`/`ProgressTrack`;
   - a dark status bar;
   - restyle More and Backup as the first users.
2. **Tab bar:** fixed slots, sliding highlight.
3. **Category icons:** migration 2 and its test, `CategoryIcon`, the icon picker in the Category form, the Categories list showing icons.
4. **Home bento.**
5. **Entry form:** kind segment, amount, the Category picker (7 + More), Account tiles, Date/Note card, Save pill.
6. **Budget:** hero with the split bar, limit tiles, restyled forms.
7. **Entries list.**
8. **Accounts screens:** list and form.

## Left to the builder

- The noise texture asset and its exact opacity. Check it on the phone; it should be barely visible.
- Exact spring settings. Keep them calm, with no bounce past about 3%.
- How `+N more` reads on the Accounts tile when there are more than 4 Accounts.
- The restyle of the screens that weren't mocked, following the patterns above.
