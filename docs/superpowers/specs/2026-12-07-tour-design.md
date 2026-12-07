# Orbi's tour

Small change. The user picked "Orbi shows you around" over a checklist and swipe-through pages (2026-12-07).

## Why

New users land on Home after setup without knowing what anything is or where to add their GCash, Maya or bank. The
user wants a step-by-step guide that points at things: "add accounts here, you'll see this and that".

## What happens

Right after setup, once Home has loaded, the screen dims, one thing stays lit, and Orbi explains it in a bubble with
Skip, "2 of 5" and Next. All five things are on Home, so the tour never changes screens.

| # | Lit up | Orbi says |
|---|--------|-----------|
| 1 | The big number | This is what's safe to spend today. Stay under it and your money lasts until payday. |
| 2 | The + button | Spent something? Tap + to log it. Money coming in goes here too. |
| 3 | The Budget tab | Set a budget for the month here, and see where your money went. |
| 4 | The Orbi icon, top right | This is me! Turn me on and I can log things for you. Just tell me what you spent. |
| 5 | The Accounts tab | Last one! Add your GCash, Maya or bank here to see all your money in one place. |

The last bubble's buttons are **Done** and **Add an Account**, which opens the Add Account form. Accounts comes last, so
the tour ends with doing it *(Claude's call)*.

- Skip, or Android's Back, ends the tour. It doesn't come back by itself.
- Settings gets "Show me around", which goes Home and plays it again.
- People already using Kepler don't get it after updating, nor do people who restore a Backup during setup.
- The words are fixed, so it works offline, with Orbi off, and uses no messages.
- Tapping the dimmed area or the lit thing does nothing, so a stray tap can't lose your place.

## Approaches

- **Our own overlay (picked):** one dimming layer with a hole, drawn over the tabs with react-native-svg, already installed.
- A tour library: a new dependency for a small job, and it must keep up with React Native's versions.

## Left to the builder

- The five things report where they are on screen; if one can't be found, skip that stop.
- The bubble goes above or below the lit thing, wherever there's room, and fits small screens and large text.
- TalkBack reads each bubble and can't wander behind it. No animation under Remove animations.
- A setting marks the tour as due when setup finishes, and clears when it starts, so a crash can't trap anyone in it.
