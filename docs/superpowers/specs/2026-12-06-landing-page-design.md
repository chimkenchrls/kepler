# Landing page

Decided with the user on 2026-12-06. Mockups: https://claude.ai/artifact/AUSM5RF9o5oTKAddHDhS28, tab **A+B Mix** (version `1796571827-d9d1`). Tabs B and C were the other directions and were not chosen. The mockup's source is saved beside this file as `2026-12-06-landing-page-mockup.html`. The mockup shows the look; this document is the source of truth for anything it doesn't show.

## Why

Kepler is launching publicly, and the "Public launch" decision in `docs/vision.md` says a landing page may offer the APK before the Play Store listing exists. People need one place to learn what Kepler is and download it. It is also a portfolio piece, so it should look as deliberate as the app.

## Goals

- **One page** that says what Kepler is and lets people download it, in plain, friendly English with a little Taglish in examples.
- **For people in the Philippines** who spend with cash, GCash, Maya and bank accounts. Most arrive on an Android phone from a shared link, so it is built for phones first.
- **Looks like the app:** the monochrome design system from `2026-11-29-monochrome-redesign-design.md`, with the tokens from `src/theme.ts`.
- **Shows rather than tells**, with three interactive parts: the today's number sliders, a tappable Orbi, and the second-law orbit.
- **Depth from parallax** (layers moving at different speeds as you scroll) that stays smooth on a mid-range Android phone.

## Non-goals

- A light look. The page is dark only, like the app's default. The app's Light look can come to the page later.
- Pages beyond the landing page and the privacy policy (`site/privacy.html`, added 2026-12-07): no blog, no docs, no pricing page, no Filipino-language version. No terms and conditions until the Play Store release.
- Sign-up, a mailing list, or a contact form.
- The Play Store listing itself (that's the store-ready project).
- A working Orbi on the page. Orbi's demo on the page is drawings and canned lines; nothing calls Gemini.

## Anti-goals (a failure even if it works)

- **Anything that calls the backend or Gemini from the page.** The page is static. No API keys, no `EXPO_PUBLIC_*` values, nothing from `infra/`.
- **Red used for decoration.** Red `#F87171` appears only where the app uses it: over a limit, over today, negative amounts.
- **Text under 4.5:1 contrast**, including the small mono labels.
- **Jank on a phone:** parallax or the orbit that stutters on a mid-range Android, or a page that scrolls sideways at 360 px.
- **Motion that ignores the phone's setting:** with "remove animations" on (`prefers-reduced-motion`), parallax, the float, the blink and the boop are off, and changes are fades.
- **Made-up proof:** no testimonials, download counts, ratings or press logos.
- **A privacy promise broader than the truth** (see Privacy below).

## Constraints

- **Static files only:** HTML, CSS, JavaScript and the fonts. It must work with no server code.
- **Fonts:** Geist (headings 600, letter spacing about −0.05em; body 400/500) and Geist Mono (11 px uppercase labels, tracking 0.08em; numbers with tabular figures).
- **Works at 360 px wide** with no sideways scroll, and at desktop widths on a strict grid.
- **Motion:** UI motion stays under 300 ms with a strong ease-out and no bounce. Parallax moves elements with `transform` only.
- **The APK link** depends on the development build producing an APK. Until then the button can point to the GitHub Releases page.
- **Play Integrity:** a directly downloaded APK fails Play Integrity, so Orbi needs another check for those installs (settled in the "Orbi for the public" project, per `docs/vision.md`). The page must not promise Orbi works the same for APK installs until that's settled.

## The page, top to bottom

Built in `site/` (2026-12-07). The critique of the mockup (`.impeccable/critique/`, 23/36) changed several things; this section describes the page as built.

A sticky top bar (solid `bg` with a hairline, like the app's top bar): the Kepler mark and "Kepler" on the left, a small `Download ↓` pill on the right. No small labels above section titles: each title speaks for itself. Mono labels stay where they label data (`TODAY`, `TOMORROW`, tile names).

Behind everything sits **the orbit**: one ellipse in `#3F3F46` with a dim sun and planet, fixed to the screen and sized `min(100vw, 140vh)` so the whole ellipse always fits. **Scrolling is time:** the page is one lap, from `orbitPoint` in `src/rules/orbit.ts`, so the planet races past the sun and crawls on the far side. On wide screens (960 px and up) it is turned half a lap, so the sun sits behind the phone column instead of behind text. It dims to 25% while the second-law diagram is on screen, so there's one sun at a time.

On wide screens a **sticky phone** sits in a right-hand column and swaps screens (240 ms fade, slide and a 2 px blur) as each section reaches the middle of the screen:

| Section | Phone screen |
|---|---|
| Hero, How it works, Why "Kepler" | Home (with the app's tab bar) |
| Orbi | Orbi chat (pamasahe 40, ulam 85, load 50 → 3 cards, Save all ₱175) |
| Privacy | About |
| Features | Accounts with the savings goal (with the tab bar) |

On phones there is no sticky phone: the hero shows Home and the Orbi section shows the chat, in the flow of the page. Once the hero's download button scrolls away, a **floating `Download the APK` pill** appears at the bottom (thumb reach) and hides again when another download block is on screen.

1. **Hero** (a hairline frame; the crosshair marks were removed on 2026-12-07), in this order:
   - "Keep your money in orbit."
   - `TODAY`, a huge **₱320**, "left for today".
   - "Kepler is a budget app for Android that works out one number every morning: how much you can spend today, across cash, GCash, Maya and your bank, so your money lasts until payday."
   - **The download block:**
     - The `Download the APK ↓` pill. On a computer, a QR code that downloads the APK sits beside it ("Scan with your Android phone").
     - A mono line: `v1.0.0 · Free · Android · <size>`, then "Coming soon to Google Play and the App Store." as plain text, not store badges. The size and version come from the latest GitHub release when one has a `.apk`; otherwise the size is left out.
     - On iPhone and iPad: "Kepler is Android only for now. Open this page on an Android phone to get it."
     - **How to install**, closed until tapped, with 3 steps:
       1. Download the APK, and Chrome's "can be harmful" warning is its standard message for apps outside the Play Store, so tap Download anyway.
       2. Open it and allow installs: turn on "Allow from this source", go back, tap Install.
       3. Updating later: install the new APK over the old one; your entries stay.
     - "Open source: every line is on GitHub."
2. **How today's number works:** "Your money, split evenly until payday.", then "One sum, worked out for you every morning."
   - Three step tiles: Money in, Days left, Today.
   - **The sum** `₱4,800 ÷ 15 = ₱320`, always on one row, with mono captions, driven by three sliders: money in spending accounts (₱0–₱20,000), days until payday (1–31), spent today (₱0–₱1,000, starting at ₱0).
   - **The result is Tomorrow**, so it never repeats the sum's answer:
     - a big `₱342 a day`;
     - a mono line `Spent ₱0 · ₱320 left today`, which becomes `Spent ₱400 · ₱80 over today` in red;
     - a line saying why: spend less and the rest spreads out, right on pace, or went over so the next days shrink.
     - On the last day it says "Payday" and that a new month starts.
   - The rule is the app's: start of today ÷ days left, rounded down. Tomorrow = (money − spent) ÷ (days − 1), rounded down, never below ₱0.
   - The phone's Home follows the sliders (hero amount, track, days tag, accounts total and balances). The hero's own ₱320 stays put: it's today's number.
3. **Orbi:** "Say it the way you'd text it."
   - **Tappable Orbi** (about 140 px): each tap moves to the next of the six faces. A row of six dot buttons jumps to any face, so you can go back.
   - The line sits in a speech bubble beside Orbi: happy, cheeky, thinking, celebrating, worried, surprised, with the lines as before.
   - The face change settles in 200 ms (scale from 0.92 with a 2 px blur); with reduced motion it fades. Orbi floats and blinks as in the app.
   - **Three tiles**, with entry rows drawn flat inside them (hairlines, no card inside a card):
     - Type: `kape 120, grab 230 gcash` → 2 rows. This is a different line from the chat phone's, on purpose.
     - Say: a waveform and "load 99 tapos jeep 13".
     - Snap: a ₱250 payment slip → one row, "The photo isn't kept."
   - Under them: "Orbi needs an internet connection and is opening up gradually during early access. Everything else in Kepler works offline." This covers the Play Integrity question for APK installs without promising anything.
4. **Privacy:** "Your money stays on your phone.", then "Orbi is the one exception. Here's what it sees." Four rows:
   - Your entries stay on your phone.
   - Orbi runs on Google Gemini (name, totals, balances, category and account names, entries it looks up; sent for the Home line too, not only when asked).
   - Voice notes and photos aren't kept by Kepler; Google may hold a copy for a short time to check for misuse.
   - Backups go where you send them.
   - Then a link to the full privacy policy. App terms are lowercase in page copy ("category", "account").
5. **Features:** "The rest of a good budget app." Four tiles (Accounts; Budget and limits, with the one red `₱40 OVER`; Where it went; Savings goals), two columns when there's room. Then one line: app lock with your fingerprint, hide balances in public, export every entry to CSV.
6. **Why "Kepler":** "You've been scrolling along an orbit."
   - The diagram of 8 equal-time slices only animates while on screen.
   - Pause/Play, and a slider labelled "Drag through a month", reading `Payday`, `Day 2` … `Day 30`. The point nearest the sun is payday.
   - The text is the About screen's.
7. **Footer** (the privacy page has a one-line version): the mark, "Keep your money in orbit.", the download button and the store line; then two link columns: Kepler (About, which goes to Why "Kepler", How it works, Orbi, Features), and Help (How to install, Report a problem, Privacy policy, Source code on GitHub); then "© 2026 Kepler" and the version.

**Pop-ups** (2026-12-07), so links don't throw people onto GitHub: Download while there's no APK ("Almost ready"), Report a problem (explains GitHub first), and the privacy policy. The privacy pop-up loads `site/privacy.html`, which also stays a page of its own because Google Play needs a link to it. They are sheets from the bottom on phones and centred on wide screens; the X, Esc or a tap outside closes them.

## Design rules

- **Colours** are the dark tokens in `src/theme.ts` and nothing else: `bg #09090B` with a soft `#18181B` glow at the top, `surface #111113`, `raised #18181B`, `track #27272A`, `text #F4F4F5`, `muted #A1A1AA`, `faint #71717A` (only for big decorative glyphs like `÷` and `=`), hairlines `rgba(255,255,255,0.08)`, a 1 px top highlight `rgba(255,255,255,0.06)`, `danger #F87171`. No pure `#000` or `#FFF`; Orbi's eye highlights use `#F4F4F5`.
- **Surfaces:** hairline border and top highlight; radii 22 (hero tiles), 18 (cards), 14 (small), 999 (pills). Shadows only under floating things: the download pill and the phone.
- **Film grain** over everything at about 6%, never catching taps.
- **Headings:** 72 px max for the title, 50 px for section titles, and the daily number up to 168 px. Body 16–18 px. Mono labels uppercase, not numbered.
- **Touch targets** at least 44 px; visible focus rings; real `<button>`, `<a>` and labelled `<input>`s.

## Motion

- **Parallax:** each layer moves by (its distance from the middle of the screen × its speed). This is capped at ±48 px, so a layer never drifts onto the text beside it, and runs at 60% strength below 700 px wide. One `requestAnimationFrame` per scroll; read all positions first, then write all transforms.
- **The background orbit** is set from the scroll position on the same frame.
- **Screen swaps** on the sticky phone: 240 ms fade, 10 px slide and a 2 px blur that hides the crossfade.
- **Things you drag follow your finger with no easing:** the slider values and the phone's bar. The floating download pill comes in in 240 ms and leaves in 160 ms.
- **Press:** buttons scale to 0.97 (Orbi to 0.95) while pressed.
- **Reduced motion:** no parallax, no float, blink or boop; the law diagram starts paused (Play still works); entry cards fade instead of sliding.

## How it's built

- **Plain static files in `site/`** (the recommended approach, picked 2026-12-07): `index.html` (all copy), `styles.css`, `main.js` (the phone pictures, Orbi, the sliders, the scroll orbit), `fonts/`, `grain.png`, `qr.svg`, `favicon.svg`, `og.png`. No build step and no dependencies.
- **Fonts are self-hosted:** Geist 400/500/600 and Geist Mono 400/500, cut down to the characters the page uses (including ₱) and compressed to WOFF2, about 52 KB in total, licence in `fonts/OFL.txt`.
- **Without JavaScript,** every word still shows; the phones, Orbi and the sliders' live behaviour need it.
- **The APK link** is `https://github.com/chimkenchrls/kepler/releases/latest/download/kepler.apk`, so **every release must attach the APK named exactly `kepler.apk`**. Until then, Download opens an "Almost ready" pop-up and the QR code stays hidden. **With the first release, set `RELEASED` to `true` in `site/main.js`.**
- Expo web and site frameworks were the other options: a large bundle for one static page, or more setup than one page needs.


## Still to decide

- **Hosting and address:** GitHub Pages (free, simplest), or Cloud Storage or Firebase Hosting in `kepler-app-5658` with Terraform. A custom domain or not. `og:image` needs the site's full address once it has one.
- **When it goes live:** after the development build produces the first `kepler.apk` release.
- **Analytics:** none for now, which keeps the privacy section simple.


## Checks before it goes live

- On a mid-range Android in Chrome at 360 px, scroll the whole page for smoothness.
- Turn on Remove animations, and check: no parallax, float or blink; changes fade.
- Tap through Orbi's faces and the dots.
- Drag every slider to its ends.
- Open "How to install".
- Download from the real release.
