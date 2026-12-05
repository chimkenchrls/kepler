# Orbi: Kepler's money coach (Phase 2)

Decided with the user on 2026-12-05. Replaces Phase 2's plain "AI logging": logging now goes through Orbi. Mockups: https://claude.ai/artifact/7zdmx3QJuMNWNnkkZe7aY4 (pages "Mascot", the "Orbi, redrawn" frame, and "Orbi in the app", option B).

## Why

The user wants a **money coach** and a **friendly face** for Kepler: a character they can talk to about their money, who also speaks up when something is worth saying. Logging by typing ("pamasahe 40, ulam 85, load 50") becomes one of the things Orbi does, so all the AI lives in one place. It is also the portfolio's centrepiece: a Gemini app with function calling, a backend on Google Cloud, and usage limits.

## Goals

- **Orbi**, the planet from the logo with a ring, glossy eyes and six expressions (happy, cheeky, thinking, celebrating, worried, surprised), drawn in shapes like the logo (react-native-svg), in the app's monochrome look, working in Dark and Light. Floats and blinks; still under reduce motion.
- **Talk to Orbi** by typing. It answers from the user's real numbers ("Can I afford a ₱1,500 shoe?").
- **Log through Orbi** by typing. Orbi turns a message into proposed Entries shown as cards; nothing saves until the user taps Save all (or edits one).
- **Orbi's line on Home**: a short line under today's number, with the matching face, that opens the chat when tapped.
- **Voice** (hold to talk) and **receipt / GCash / Maya screenshot scanning**, both ending in the same chat and the same proposal cards.
- Orbi replies in **English**, short (one to three sentences), cheerful and a bit cheeky, never shaming. It understands Taglish input.

## Non-goals

- Notifications from Orbi while the app is closed: needs the development build, which comes after Phases 2 and 4.
- Payments, login and a public release (see Subscriptions, later).
- Saving the chat between app launches: a conversation lasts until the app is closed.
- Syncing Entries to the cloud. The data stays on the phone; the server keeps none of it.
- Orbi changing or deleting existing Entries ("I logged ulam twice"). It only proposes new ones; fixes go through the Entries tab. *(Claude's call; easy to add later as another function.)*
- Investment or financial-product advice. Orbi coaches day-to-day spending against the user's own budget.

## Anti-goals (a failure even if it works)

- A wrong total. Orbi must never do the maths itself on raw lists; Kepler's code computes every total it states.
- An Entry saved without the user's tap.
- The Gemini key anywhere but the server (`CLAUDE.md`'s hard rule).
- A bill the user didn't expect: the server must refuse past its limits.

## Constraints

- **Expo Go**, no development build: no native modules beyond what Expo Go ships. Anything that needs one waits.
- The user has a **paid Gemini API** key, so Google doesn't train on what's sent.
- The key lives in Secret Manager in the cloud and in a git-ignored `.env` locally; never pasted into a chat, committed, logged or bundled.
- No login (first version).
- Data lives only in the phone's SQLite database, so Gemini's look-ups must be answered by the app.

## Approaches

1. **Own TypeScript server on Cloud Run (chosen).** The server holds the key and relays: app → server → Gemini, and Gemini's look-up requests back to the app, which queries its own database and sends back only the results. Same language as the app, so types are shared; Cloud Run costs about ₱0 for one user; sets up Phase 5 (Terraform, GitHub Actions, monitoring).
2. The same server in Python. Google's fullest Gemini library and common in cloud work, but two languages and hand-copied types. Not picked: no reason given to want Python.
3. Firebase calling Gemini for the app (Firebase AI Logic with App Check). No server of our own, but App Check needs a development build and it skips the cloud work the portfolio is meant to show. Ruled out.

## What Gemini sees (decided: summaries plus look-ups)

- **Every request carries a summary** that the app computes: today's number and its state, this month's budget and spending, each Category limit and Everything else, spending per Category this month and last 7 days against the usual, Account names with balances, the Category names, the date, and the user's name if set. Totals are exact because Kepler computed them.
  - Change from the chat: Category and Account **names** are in the summary, because logging needs them to map "GCash" or "ulam". Individual Entries and their notes are not.
- **Look-ups** (Gemini function calling): when a question needs details, Gemini calls a function, the server passes the call to the app, and the app answers from SQLite. At least:
  - `find_entries`: filters by text (matches notes and Category names), Category, Account, kind, and date range; returns up to a fixed number of Entries (date, kind, amount, Category, Account, note) plus the exact count and total of all matches.
  - `totals`: the exact total over a date range, grouped by Category, Account or day.
- **Logging** is a function too: `propose_entries` returns Entries (kind, amount, Category, Account, date, note; Transfers with to-Account and Fee). The app shows them as cards and validates each with the same rules as the Add form (`validateEntry`); invalid ones say why and can be edited.
- Every Orbi reply carries one of the six **moods**, which sets Orbi's face.
- The About screen's "Your data" text changes to say what goes to Gemini. The first time the chat opens, Orbi says it once in a line.

## How it fits together

```
App ──message + summary + history──▶ Server ──▶ Gemini
App ◀── look-up call ── Server ◀── Gemini asks for find_entries
App ──results──▶ Server ──▶ Gemini
App ◀── reply + mood (or proposed Entries) ── Server
```

- **The server is stateless**: the app sends the conversation so far with each message. It keeps no Entries, summaries or messages; it logs no request bodies.
- **Install ID**: the app makes a random ID on first use, stores it in settings, and sends it with each request.
- **Limits** (this is also the subscription's base): the server counts messages per install ID per month in Firestore and refuses past the limit with a reply the app shows as Orbi; plus a per-minute limit, and a cap on total requests per day across all installs. A Google Cloud budget alert on the project. Numbers are the builder's call, generous for one user.
- **The app finds the server** through `EXPO_PUBLIC_ORBI_URL` (a public address, not a secret). In development it's the computer's address on the Wi-Fi, with the server reading the key from `.env`.
- **Deployment**: once typed chat works locally, the server moves to Cloud Run with the key in Secret Manager and the counts in Firestore. Terraform and a GitHub Actions deploy can follow in Phase 5.

## In the app (placement B)

- **Home**: Orbi's card sits under the hero: Orbi's face plus one line, opening the chat. The line is fetched when Home opens, at most a few times a day and only when the summary changed since the last line; the last line is kept so Home doesn't wait. No card while offline or on an error.
- **Top bar**: a small Orbi next to the bell and gear opens the chat from any screen.
- **The chat** is a full screen over the tabs, like Settings: messages, a text box, and the proposal cards inline. Orbi shows the thinking face while waiting. Offline, the limit and errors are said by Orbi in a line, never a crash.
- The + button and the Add form stay as they are.
- **Hide balances**: while it's on, the Home card shows Orbi with "Tap to talk" instead of its line, since the line has amounts in it. The chat shows amounts: opening it is deliberate. *(Claude's call.)*
- The install ID only identifies an install, it doesn't prove anything: someone could make new IDs to dodge the per-install limit. The cap across all installs is what protects the bill.

## Build order (Phase 2)

1. The server, running locally: typed chat with the summary and look-ups. The `<Orbi>` drawing and the chat screen in the app, opened from the top bar.
2. Logging by typing: `propose_entries` and the confirmation cards.
3. Orbi's line on Home.
4. Move the server to Cloud Run (Secret Manager, Firestore counts, budget alert).
5. Voice: hold to talk, recorded with an Expo Go module, the audio sent to Gemini (Expo Go has no speech-to-text, so Gemini does the listening).
6. Scanning: pick or take a photo of a receipt or a GCash/Maya screen, sent to Gemini, ending in proposal cards. The image is not stored, on the phone or the server.

## Subscriptions, later (designed now, built at publish)

When Kepler goes public there will be a free plan and **Kepler Plus**. Both use the paid Gemini key; they differ in how much Orbi you get: Free has logging and the Home line plus a monthly allowance of chats and a few scans; Plus has much more. Gemini's free API is not used for free users: its limits are shared across the whole app, and it trains on what's sent.

Built now: the install ID and the per-install monthly counter, with one limit. Later: Google Play Billing (needs the development build and a Play Console account), login so a plan follows the user to a new phone, a higher limit for Plus IDs, and terms and a privacy policy.

## Left to the builder

- The Gemini model: a current Flash-class model, checked against Google's docs when planning. The AI accuracy suite can settle it later.
- The server framework, folder (`server/` at the repo root is the suggestion), and how the app and server share types.
- The exact summary fields, function schemas, limits and the Home line's refresh rule within the above.
- How Edit on a proposal card reaches the Add form, prefilled.
- The `<Orbi>` component's structure, porting the canvas drawing.
- Glossary entries for Orbi, Summary and Look-up.
- Tests: rules tests for the summary, the look-up queries and proposal validation; server tests with Gemini mocked. No real key in tests or CI.
