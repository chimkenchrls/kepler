# Daily streak

Planned with the user on 2026-12-11. The user picked what counts (C), the Home card (A), outfits, and the "something more" (daily celebration and planets). Anything marked *(Claude's call)* is a proposal the user can change.

## Why

The user wants people to enjoy opening Kepler every day, instead of forgetting to log their expenses.

## Goals

- A reason to come back daily, and something to look forward to: a small reward every day, a planet every week, an outfit now and then.
- Fair on days with nothing to log.

## Non-goals

- Streak freezes, points, sharing or leaderboards.
- Extra Orbi messages as a prize: they cost money, and a streak is easy to fake.
- A streak notification. The 9 PM reminder isn't confirmed on the phone yet; test that first, then decide.

## Anti-goals

- Guilt. A broken streak never gets a sad Orbi or a scolding.
- Losing a prize. Once won, it stays.
- Getting in the way of logging: the celebration is short, and a tap skips it.

## What counts

- A day counts when it has any Entry **dated** that day (Expense, Income or Transfer), or the user tapped "I spent nothing today" on it.
- The streak is how many days in a row count, up to today. Until today counts, it shows the streak up to yesterday: there is until midnight.
- Logging something with a missed day's date repairs the streak. Deleting a day's only Entry can break it.
- A missed day starts the streak again from 0.
- Entries from before this update count too *(Claude's call)*. Prizes they earned are added quietly on first open, with no pile of pop-ups.

## What the user sees

### Home: the streak card

Under Limits and Accounts (moved from under Orbi's card, the user's choice, 2026-12-11). A flame and "18 days", a tag "PLANET IN 3 DAYS", this week Monday to Sunday (filled = counted, ring = today, faint = missed or still to come), then the button **I spent nothing today**.

- Once today counts, the button becomes "Done for today".
- At 0, the number reads "Start a streak today". At 1, "1 day".
- After the last planet, the tag shows the next outfit ("CROWN IN 16 DAYS"), then goes away.
- Tapping the card anywhere else opens the Streak screen.

### Choosing how it shows (added 2026-12-11)

The user found the card big and asked for a choice: Settings → Preferences → **Streak on Home**: Card, Small number or Both. It starts on Both.

- The small number is a flame and the days, on the date line above the greeting (beside the greeting it would shrink a long name). The flame is solid once today counts. It opens the Streak screen.
- It shows at 0 too: with the card hidden, it's the only way to the Streak screen.
- "I spent nothing today" is also at the top of the Streak screen, for anyone who hides the card. Orbi celebrates on the next visit to Home.

### Every day: the celebration

The first time Home is in view after today counts, Orbi celebrates over Home for about 1.7 seconds: "19 days!" and "See you tomorrow." On a day that wins an outfit, the second line names it: "Orbi got a salakot!"

- Once a day. If the Entry was saved in Orbi's chat or on another tab, it plays on the next visit to Home.
- The buzz is the one saving an Entry already gives; "I spent nothing today" gives the same one.
- Never over the app lock, the intro or Orbi's tour. No movement under Remove animations. TalkBack reads it.

### Every 7 days in a row: a planet

After the celebration, a card: "You discovered a planet", its drawing, name and fact, and **Add to my planets**. A broken streak starts counting to 7 again. Planets come in this order:

| # | Planet | Fact |
|---|--------|------|
| 1 | Kepler-22b | It sits where water could be liquid, not too hot and not too cold. |
| 2 | Kepler-186f | About the size of Earth, circling a small red sun. |
| 3 | Kepler-16b | It orbits two suns, like Tatooine in Star Wars. |
| 4 | Kepler-37b | A tiny world, only a little bigger than our Moon. |
| 5 | Kepler-78b | Its whole year lasts about 8.5 hours. |
| 6 | Kepler-7b | The first planet outside our solar system to have its clouds mapped. |
| 7 | Kepler-452b | Its year is 385 days, almost like ours. |
| 8 | Kepler-90i | Found with the help of AI. |
| 9 | Kepler-10b | Its year is shorter than one Earth day. |
| 10 | Kepler-62f | Only 40% bigger than Earth. |
| 11 | Kepler-444b | More than twice as old as Earth. |
| 12 | Kepler-1649c | Scientists missed it at first, then found it in old data. |

Twelve is 12 weeks *(Claude's call)*; more can be added later. The drawings are imagined.

### Outfits for Orbi

| Streak | Outfit |
|--------|--------|
| 3 days | Party hat |
| 7 days | Salakot |
| 14 days | Sunglasses |
| 30 days | Astronaut helmet |
| 100 days | Crown |

Orbi puts on a new outfit by itself. On the Streak screen, tapping a won outfit wears it, and tapping the worn one takes it off. Orbi wears it everywhere except the 22-point top bar icon, where it's too small to read *(Claude's call)*. It works with Orbi's chat turned off.

### The Streak screen

Title "18 days". A tile with the sun and the planets found moving on their orbits, plus a dashed orbit for the next; then Your planets (name, fact, "Next planet in 3 days"); then Orbi's outfits, with locked ones faded and their day count.

## Approaches

- **What keeps a streak:** logging only (unfair on no-spend days), opening the app (doesn't get anything logged), or **logging or "I spent nothing today" (picked).**
- **On Home:** **a card (picked)**, or a small number beside the greeting with the button one tap away.
- **Counting:**
  - **From the Entries each time, plus a saved list of no-spend days (chosen by Claude).** Late logging, edits, deletes and Restore all just work.
  - A saved counter: goes wrong when an Entry is added late, moved or deleted.
  - A ₱0 Entry for a no-spend day: the database requires at least 1 centavo, and it would clutter every list.

## How it's built

- No change to the database tables. New settings, which a Backup already holds: the no-spend days, the most planets and longest streak so far, the last day celebrated, and the outfit worn.
- **Prizes stay won:** planets = the total of (each run's length ÷ 7, rounded down); outfits = the longest run. Each is the larger of that and the saved best, so deleting Entries can't take one back. A planet above the saved best is a new one to show. If several are new at once (a repaired streak), only the newest gets a card.
- The streak maths is plain code in `src/rules/`, with tests: today not counted yet, a gap, a repaired gap, month and year ends, no-spend days, prizes kept after a delete.
- The outfit is drawn inside `Orbi`, so every place that shows Orbi gets it, with all six faces.
- Monochrome, in both the Dark and Light looks. No new dependency.
- Two parts, released together: first the streak, card, celebration and outfits; then the planets.

## Left to the builder

- Exact drawing and motion, following the mockup (`.superpowers/brainstorm/12758-1796985088/content/streak.html`, local only).
- Fitting 12 planets in the tile on a small phone.

## Done when

Lint, typecheck and tests pass, and on the phone: logging or the button fills today and celebrates once; a 7th day finds a planet; an outfit shows on Orbi; closing and reopening keeps it all.

Also add Streak, Planet and Outfit to `GLOSSARY.md`, and this decision to `docs/vision.md`.

## Sources for the planet facts

Each fact was checked on its NASA page on 2026-12-11.

[22b and 186f](https://science.nasa.gov/earth/finding-another-earth/), [16b](https://www.nasa.gov/image-article/where-sun-sets-twice/), [37b](https://www.nasa.gov/image-article/tiny-planet/), [78b](https://www.nasa.gov/image-article/kepler-78b-first-earth-sized-rocky-planet/), [90i](https://www.nasa.gov/news-release/artificial-intelligence-nasa-data-used-to-discover-eighth-planet-circling-distant-star/), [7b](https://www.nasa.gov/news-release/nasa-space-telescopes-find-patchy-clouds-on-exotic-world/), [452b](https://www.nasa.gov/news-release/nasas-kepler-mission-discovers-bigger-older-cousin-to-earth/), [10b](https://science.nasa.gov/exoplanet-catalog/kepler-10-b/), [62f](https://www.jpl.nasa.gov/news/kepler-discovers-its-smallest-habitable-zone-planets/), [444](https://www.jpl.nasa.gov/news/astronomers-discover-ancient-system-with-five-small-planets/), [1649c](https://science.nasa.gov/universe/exoplanets/earth-size-habitable-zone-planet-found-hidden-in-early-nasa-kepler-data/)
