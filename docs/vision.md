# Kepler: vision

Kepler is a mobile budget app for one person in the Philippines. It tracks the monthly budget and, more importantly, answers one question every day: **how much can I spend today?**

Money moves through cash, GCash, Maya and bank accounts, and much of it is cash that is easy to lose track of.

## Standard features

These are the features most budget apps have.

- Manual expense and income entry
- Categories, including custom ones
- Multiple accounts: cash, GCash, Maya, bank
- Monthly budget and per-category limits
- Charts and reports: weekly, monthly, yearly
- Bill and subscription reminders
- Savings goals
- Search and filter transactions
- Export to CSV, and backup

## What makes Kepler different

- **Daily number.** "₱320 left for today", calculated from the remaining flexible money divided by the days until payday. It updates every day.
- **Taglish multi-item logging with Gemini.** Typing or saying "pamasahe 40, ulam 85, load 50" creates 3 categorized entries.
- **Receipt and GCash/Maya screenshot scanning with Gemini.** Only the extracted data is stored. Images are not kept.
- **Nightly wallet count.** Enter the actual cash on hand. The difference from logged spending shows up as "untracked cash".
- ~~**Payday mode.**~~ Dropped (see Decided).
- **AI accuracy test suite.** 100+ real Taglish inputs with expected results, run in CI, with the accuracy score shown in the README.

## Build phases

See `CLAUDE.md` for the phase list and the current phase.

## Decided

- **Daily number** (2026-11-30): money in counted Accounts ÷ days until the next allowance or salary, guessed from how often it comes (weekly, twice a month, monthly; 2026-12-07); it stops dividing when that's late, is fixed for the day, and rolls over at midnight. Overspending shrinks the following days on its own. Payday mode's bills and savings come later. Called "Safe to spend" in the app since 2026-12-07 ("Today's number" confused people). Full design: `docs/superpowers/specs/2026-11-30-daily-number-design.md`.
- **Wallet count** (2026-12-01, changed 2026-12-02): no Count screen. When an Account's balance doesn't match the real money, the user logs the difference with Add as an Expense or Income in the "Untracked" Category, so balances and today's number stay right. Full design: `docs/superpowers/specs/2026-12-01-wallet-count-design.md`.
- **Quick log from outside the app** (2026-12-02): a pinned, silent "Tap to log" notification that opens the Add form, turned on in Settings → Reminders. A text box in the notification or a home-screen widget waits until this proves too slow. Full design: `docs/superpowers/specs/2026-12-02-quick-log-notification-design.md`. Expo Go 58 can't create Android notification channels (expo/expo#53907), so this notification and the 9 PM reminder need the development build. Tap to log works on the phone there (tested 2026-12-07); the 9 PM reminder is not yet confirmed.
- **Preferences** (2026-12-04): a Settings → Preferences screen with four settings. Name is asked as the first, skippable setup step and greets the user on Home. Look is Dark, Light or Match phone, and switches every screen instantly. App lock uses the phone's own fingerprint or screen lock, on every cold start and after 60 seconds away, and never applies when the phone has no screen lock. Hide balances shows ₱•••• instead of amounts, except in boxes the user types into. Login waits for the backend. Full design: `docs/superpowers/specs/2026-12-04-preferences-design.md`.
- **Accounts tab and Settings** (2026-12-04): the bottom bar's last slot is Accounts (balances get checked often). The gear icon opens Settings (Preferences, Categories, Today's number, Reminders, Backup & restore, About) over the tabs, with the bottom bar hidden.
- **Payday mode** (2026-12-05): dropped. The user judged it unnecessary: setting money aside for bills, savings and padala isn't needed on top of today's number. This finishes Phase 3.
- **Intro** (2026-12-05): every cold start opens on the Kepler mark animating (the planet orbits the sun, Kepler's second law), then the name, for 2.2 s before the app or the app lock. A tap skips it. First open still goes on to the setup. Mockups: https://claude.ai/artifact/7zdmx3QJuMNWNnkkZe7aY4 (version C).
- **About, no T&C** (2026-12-05): Settings → About has the tagline ("Keep your money in orbit."), why the name (Kepler's second law), a one-line privacy promise (everything stays on the phone), links to the source code and GitHub's licence list, and the version. Terms and conditions wait for a Play Store release; a privacy policy waits for that or Phase 2, when text starts going to Gemini.
- **Orbi** (2026-12-05): Phase 2 becomes Orbi, a mascot (the logo's planet) that coaches and logs, powered by Gemini through a TypeScript server on Cloud Run. Gemini gets exact summaries plus the Entries it looks up; logging and voice and scanning go through Orbi's chat, confirmed with a tap. Answers several open questions below: backend language (TypeScript), safety without login (install ID, usage counts and caps), Gemini privacy (paid tier, summaries plus look-ups), voice (audio sent to Gemini). Subscriptions are designed for a public release. Full design: `docs/superpowers/specs/2026-12-05-orbi-design.md`.
- **Public launch** (2026-12-06): free on the Play Store for real users. Orbi gets a monthly message allowance, with the Home line on its own cheap daily limit. A paid tier waits until users ask for more. Order: development build, Orbi for the public (Play Integrity, allowance in the app, Gemini paid tier), store-ready (privacy policy, listing, production server, 14-day closed test with 12 testers), paid tier later. A landing page may offer the APK before Play. Orbi for the public is built (see Decided); store-ready is next.
- **Orbi for the public** (2026-12-07): built, deployed and working on the phone. The server only answers the real Kepler app, checked with Google's app check, which also works for the APK from the website; it stops when the month's 5 USD is used, gives each install 30 messages a month shown in the app, and has a cheap daily limit for the Home line. Orbi sends nothing until the user agrees in the app, and can be turned off again. The app says "an outside AI service" rather than Google Gemini (the user's choice); the privacy policy names Google. Orbi greets you when the chat opens and shows typing dots while it thinks. For the public APK: make a separate build profile, and never publish the development one, which can run any code under our signing key. It runs on `gemini-3.5-flash-lite`: on 23 Taglish messages, twice, it matched `gemini-3.8-flash` (23/23 both times) at about an eighth of the cost and six times the speed. Full design: `docs/superpowers/specs/2026-12-07-orbi-public-design.md`.
- **Orbi in the cloud** (2026-12-05): Orbi's server runs on Cloud Run in `kepler-app-5658` (Singapore), set up with Terraform from the start; the key is in Secret Manager, counts in Firestore, and a 5 USD (about 300 PHP) monthly budget alert. Full design: `docs/superpowers/specs/2026-12-05-orbi-cloud-design.md`.
- **Orbi voice and scanning** (2026-12-06): hold to talk, or scan a payment screen or receipt; a `/read` route turns it into text that goes through the normal chat; one card per receipt, with money in and transfers included; nothing kept. Full design: `docs/superpowers/specs/2026-12-06-orbi-voice-scanning-design.md`.
- **Where it went** (2026-12-06): Phase 4's first chart, a screen of one month's spending by Category, biggest first, with each Category's Entries a tap away, opened from the Budget tab; counted the same way as the Budget tab. Trends across months, weekly and yearly views wait. Full design: `docs/superpowers/specs/2026-12-06-where-it-went-design.md`.
- **Savings goals** (2026-12-06): a goal is a name, a target, maybe a date, and one Savings Account; it starts from ₱0 when made and fills with what's added to that Account. Shown at the top of the Accounts tab with a per-month amount when there's a date. Every Account is now for Spending or Savings (renamed from "counts toward today's number"); only Spending Accounts count in today's number. A first version with several Accounts per goal and a "count what's already there?" question was too confusing and was simplified after the phone test. Full design: `docs/superpowers/specs/2026-12-06-savings-goals-design.md`.

- **Landing page** (2026-12-06): one static page to learn about Kepler and download the APK (Play Store "coming soon"), dark and monochrome like the app. It has a big ₱320 daily number, an orbit behind the page that turns as you scroll (Kepler's second law), a phone beside the text whose screen swaps by section, sliders driving a live "₱4,800 ÷ 15 = ₱320" sum, a tappable Orbi that cycles its six faces, and the About screen's privacy wording. Chosen from three directions as "A+B Mix", then critiqued and built in `site/` (2026-12-07): direct APK link with install steps, honest privacy wording, the orbit always fully on screen, a "Tomorrow" result for the sliders, four feature tiles. Mockups: https://claude.ai/artifact/AUSM5RF9o5oTKAddHDhS28. Full design: `docs/superpowers/specs/2026-12-06-landing-page-design.md`.

- **Orbi's tour** (2026-12-07): after setup, Home dims and Orbi points out five things: the big number, +, Budget, Orbi and Accounts. Settings → Show me around plays it again. Full design: `docs/superpowers/specs/2026-12-07-tour-design.md`.
- **App Store line** (2026-12-07): the landing page keeps "Coming soon to Google Play and the App Store". The iPhone version isn't scheduled yet; Kepler is Android only until then.
- **New version notice** (2026-12-07): the website's app (the `public` EAS profile only, via `EXPO_PUBLIC_UPDATE_CHECK`; never a Google Play version) asks GitHub's latest release once a day and adds a bell alert that opens `kepler.apk` in the browser. Each release needs a higher `version` in `app.json` and a GitHub release tagged with it, holding `kepler.apk`.
- **Daily streak** (2026-12-11): a day counts when it has an Entry dated that day, or the user taps "I spent nothing today". A flame card on Home shows the streak, a short Orbi celebration plays once a day, every 7 days wins a real Kepler planet, and 3, 7, 14, 30 and 100 days win outfits for Orbi. A missed day starts again from 0 with no scolding, and prizes stay won. Home shows it as a card, a small number or both (Settings → Preferences). Tested on the phone, not yet released. Full design: `docs/superpowers/specs/2026-12-11-daily-streak-design.md`.

- **Smart 9 PM reminder** (2026-12-12): the 9 PM reminder only comes on days with no Entry and no "I spent nothing today", says "Keep your N-day streak", and opens Home. Kepler schedules the next 7 nights and redoes them on open and whenever it goes to the background. Bill reminders still wait for Google Play; budget warnings aren't needed because Safe to spend changes as you log. Full design: `docs/superpowers/specs/2026-12-12-smart-reminder-design.md`.

- **Paydays** (2026-12-22): Settings → Safe to spend lets people paid twice a month (15 & 30, 10 & 25, 5 & 20) or monthly (any day) pick their paydays; setup doesn't ask. The next payday is the first chosen one more than 5 days after pay last came, so early or late pay doesn't move it. "Same as last time" stays the default. Treating pay on the 13th or 14th as the 15th automatically was turned down: wrong for people really paid then. Plan: `docs/superpowers/plans/2026-12-22-kepler-1.0.3.md`.

- **New logo** (2026-12-07): "Swing", picked from four mockups (https://claude.ai/artifact/AaEdY3TFLyBj4V6vDyZqmt). Same orbit, sun and planet, but the orbit is thick by the sun and thin on the far side, so it reads at small sizes. Source: `assets/logo.svg`; the app draws it in `src/components/Logo.tsx`.

- **Landing page address** (2026-12-07): https://keplerph.vercel.app, on Vercel's free plan (personal, non-commercial use only, so it needs a paid plan or another host before Orbi is paid). `kepler.vercel.app` was taken. The APK stays in GitHub Releases. Deploy: `npx vercel@latest deploy --prod --cwd site --project kepler`.

- **No bank or wallet logos** (2026-12-07): Accounts show GCash, Maya and banks by name only, because logos risk a Google Play rejection and look like a scam app. A one-line disclaimer sits in the landing page's footer and About; put it in the Play listing too.

- **Setup asks for all your money** (2026-12-08): its last step takes Cash, GCash, Maya and bank amounts, any of them blank, so the first Safe to spend isn't only the cash.
- **Account names** (2026-12-08): adding an Account offers Cash, GCash, Maya or Bank (then common banks, by name), and typing a known name picks its kind. Account, Category and goal names, and the user's own name, are saved capitalized ("gcash" → "GCash", "bpi savings" → "BPI Savings").

## Open questions

These decisions have not been made yet. Each has some context and the options seen so far. None of them is a recommendation.

### Data and storage

- **Automatic backup in Phase 4?** Phase 1 has a manual Backup to a file you share wherever you like (see the Phase 1 data-loss safety net ticket). Phase 4 can add an automatic copy, for example to Google Drive or the backend once it exists.

### Landing page

- **Where is it hosted?** It is built as plain static files in `site/` (2026-12-07). Hosting is open: GitHub Pages, or Cloud Storage or Firebase Hosting in `kepler-app-5658` with Terraform; with or without a custom domain. It goes live after the development build produces the first `kepler.apk` release.

### Before the public launch

Found while writing the privacy policy (`site/privacy.html`, 2026-12-07). Asking first and the privacy wording are answered by Orbi for the public.

- **18 and over.** Google's Gemini terms don't allow apps likely to be used by under-18s, so a student audience matters. The policy says 18+; the Play listing's target age has to match.
- **A privacy contact.** The policy points to GitHub Issues, which are public. A private email address would be better.

### Kepler features

- **How does the AI test suite run in CI?** It needs a key from CI secrets, has a per-run cost, and needs a decision on whether it runs on every push or on a schedule.
