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

- **Daily number** (2026-11-30): money in counted Accounts ÷ days until the next allowance or salary, guessed as one month after the last; it stops dividing when that's late, is fixed for the day, and rolls over at midnight. Overspending shrinks the following days on its own. Payday mode's bills and savings come later. Full design: `docs/superpowers/specs/2026-11-30-daily-number-design.md`.
- **Wallet count** (2026-12-01, changed 2026-12-02): no Count screen. When an Account's balance doesn't match the real money, the user logs the difference with Add as an Expense or Income in the "Untracked" Category, so balances and today's number stay right. Full design: `docs/superpowers/specs/2026-12-01-wallet-count-design.md`.
- **Quick log from outside the app** (2026-12-02): a pinned, silent "Tap to log" notification that opens the Add form, turned on in Settings → Reminders. It works in Expo Go. A text box in the notification or a home-screen widget would need a development build, so they wait until this proves too slow. Full design: `docs/superpowers/specs/2026-12-02-quick-log-notification-design.md`. Expo Go 58 can't create Android notification channels (expo/expo#53907), so this notification and the 9 PM reminder only work on the phone once the first development build exists. Test both then.
- **Preferences** (2026-12-04): a Settings → Preferences screen with four settings. Name is asked as the first, skippable setup step and greets the user on Home. Look is Dark, Light or Match phone, and switches every screen instantly. App lock uses the phone's own fingerprint or screen lock, on every cold start and after 60 seconds away, and never applies when the phone has no screen lock. Hide balances shows ₱•••• instead of amounts, except in boxes the user types into. Login waits for the backend. Full design: `docs/superpowers/specs/2026-12-04-preferences-design.md`.
- **Accounts tab and Settings** (2026-12-04): the bottom bar's last slot is Accounts (balances get checked often). The gear icon opens Settings (Preferences, Categories, Today's number, Reminders, Backup & restore, About) over the tabs, with the bottom bar hidden.
- **Payday mode** (2026-12-05): dropped. The user judged it unnecessary: setting money aside for bills, savings and padala isn't needed on top of today's number. This finishes Phase 3.
- **Intro** (2026-12-05): every cold start opens on the Kepler mark animating (the planet orbits the sun, Kepler's second law), then the name, for 2.2 s before the app or the app lock. A tap skips it. First open still goes on to the setup. Mockups: https://claude.ai/artifact/7zdmx3QJuMNWNnkkZe7aY4 (version C).
- **About, no T&C** (2026-12-05): Settings → About has the tagline ("Keep your money in orbit."), why the name (Kepler's second law), a one-line privacy promise (everything stays on the phone), links to the source code and GitHub's licence list, and the version. Terms and conditions wait for a Play Store release; a privacy policy waits for that or Phase 2, when text starts going to Gemini.

## Open questions

These decisions have not been made yet. Each has some context and the options seen so far. None of them is a recommendation.

### Data and storage

- **Automatic backup in Phase 4?** Phase 1 has a manual Backup to a file you share wherever you like (see the Phase 1 data-loss safety net ticket). Phase 4 can add an automatic copy, for example to Google Drive or the backend once it exists.

### Backend and security

- **Backend language and framework?** For example: TypeScript (Node, sharing types with the app) or Python. It runs on Cloud Run.
- **How does the app talk to the backend safely without login?** Anything stored in the app can be extracted, so a shared secret in the app is not real protection. Options include Firebase App Check (device attestation), a per-install device token, rate limits and budget caps on the backend, or adding simple login after all. Login is wanted later, so friends can use Kepler and open it on other devices.
- **Which Gemini model?** This is a trade-off between cost, speed and Taglish accuracy. The accuracy test suite can decide it with measurements instead of guesses.
- **How is the privacy of financial data handled?** What gets sent to Gemini (only the text or image being parsed?), whether Gemini API data is used for training under the chosen plan, what the backend logs, encryption on the device and in the cloud, and how to delete everything.

### Kepler features

- **How does voice input work?** On-device speech-to-text with the text sent to Gemini, or audio sent to Gemini directly?
- **How does the AI test suite run in CI?** It needs a key from CI secrets, has a per-run cost, and needs a decision on whether it runs on every push or on a schedule.
