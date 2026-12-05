---
name: Kepler
description: A monochrome daily-money app; one number that matters, read at a glance.
colors:
  bg: "#09090B"
  surface: "#111113"
  raised: "#18181B"
  track: "#27272A"
  text: "#F4F4F5"
  muted: "#A1A1AA"
  faint: "#71717A"
  decor: "#52525B"
  danger: "#F87171"
  light-bg: "#FAFAFA"
  light-surface: "#F4F4F5"
  light-raised: "#EDEDEF"
  light-track: "#E4E4E7"
  light-text: "#18181B"
  light-muted: "#52525B"
  light-faint: "#71717A"
  light-danger: "#B91C1C"
typography:
  entry-amount: { fontFamily: "Geist", fontSize: "80px", fontWeight: 600, letterSpacing: "-0.05em" }
  hero-amount: { fontFamily: "Geist", fontSize: "64px", fontWeight: 600, letterSpacing: "-0.05em" }
  title: { fontFamily: "Geist", fontSize: "34px", fontWeight: 600, letterSpacing: "-0.05em" }
  body: { fontFamily: "Geist", fontSize: "16px", fontWeight: 400 }
  body-small: { fontFamily: "Geist", fontSize: "15px", fontWeight: 400 }
  label: { fontFamily: "Geist Mono", fontSize: "11px", fontWeight: 500, letterSpacing: "0.08em" }
  mono: { fontFamily: "Geist Mono", fontSize: "14px", fontWeight: 400 }
rounded:
  hero: "22px"
  card: "18px"
  small: "14px"
  pill: "999px"
spacing:
  gutter: "16px"
  gap: "10px"
  pad: "16px"
  hero-pad: "20px"
components:
  pill-solid: { backgroundColor: "{colors.text}", textColor: "{colors.bg}", rounded: "{rounded.pill}", height: "48px" }
  pill-outline: { textColor: "{colors.text}", rounded: "{rounded.pill}", height: "48px" }
  surface: { backgroundColor: "{colors.surface}", rounded: "{rounded.card}", padding: "16px" }
---

# Design System: Kepler

The source of truth is `docs/superpowers/specs/2026-11-29-monochrome-redesign-design.md` (plus the Preferences spec for the light look). Tokens live in `src/theme.ts`; house components in `src/components/ui.tsx`. This file is a short summary for design tools; where they differ, the spec wins.

## Overview

**Creative North Star: "The Instrument Panel, read aloud"** (chosen 2026-12-04)

Precise readouts on layered charcoal: mono labels, hairlines, crosshair marks, one big number. But the words are plain sentences a non-accountant reads at a glance ("₱320 left of ₱450 today"), not codes. Labels are not numbered (`TODAY`, not `01 / TODAY`): the user found the numbering unnecessary.

**Key Characteristics:**
- Monochrome; red only for "over" and negative amounts.
- The daily number leads every glance at Home.
- Motion is quiet and instant: feedback you barely notice, nothing on high-frequency taps.
- The one exception is the intro on every cold start (`src/components/Intro.tsx`): the mark draws itself and its planet orbits the sun at its focus, faster near it (Kepler's second law), for 2.2 s, then the name. A tap skips it; reduce motion shows it still.

## Colors

Zinc greys, two looks (dark and light) with the same roles. No pure #000 or #FFF.

- **text / muted / faint**: primary text, secondary text (≥4.5:1 on its surface), placeholders.
- **decor**: crosshair marks only, never text.
- **danger**: over and negative only.

**The One Red Rule.** Red means over or negative. Nothing else is red.

## Typography

Geist for headings, amounts and body; Geist Mono for small uppercase labels and amounts in lists (tabular figures).

## Layout

Home is a bento grid; other screens are stacks of cards with shared edges. Gutter 16, gap 10.

## Elevation & Depth

Flat by default: a hairline border and a 1px lighter top edge on every surface. Shadows only under floating things (tab bar, Save pill). No frosted glass: the top bar is solid page colour with a hairline, the tab bar a solid card-colour pill. Faint film grain on top.

## Components

Surface, Tile (pressable Surface), Pill (solid or outline), Tag, Label, Input, ProgressTrack, CategoryIcon, TabBar, MonthSwitcher, Chip. See the spec's component table.

## Orbi

Orbi is the planet character from the logo, drawn in shapes (react-native-svg) in the monochrome look, working in Dark and Light.

- **Where**: a card on Home under today's number (Orbi's face plus one line, tap to chat), a button in the top bar, and the chat screen (a full screen over the tabs, like Settings).
- **Moods**: six faces. happy is the default, the greeting and the fallback. thinking shows while Orbi waits for an answer. celebrating shows after entries are saved. worried shows when something fails, such as offline or an error. cheeky and surprised are picked by Orbi for a reply or Home line that fits (a joke, an unexpected number).
- **Motion**: Orbi floats gently and blinks every few seconds. It stays still under reduce motion, when `still` is set, and below 32 px.

## Do's and Don'ts

### Do:
- **Do** keep grey text at 4.5:1 or better in both looks.
- **Do** write labels and hero copy as plain words.
- **Do** keep ₱40 Transport from Quick log at 4 taps.

### Don't:
- **Don't** use red for anything but over and negative.
- **Don't** let layout jump (tab icons stay in fixed slots).
- **Don't** animate things tapped tens of times a day beyond a tiny press response.
- **Don't** number labels (`01 /`).
