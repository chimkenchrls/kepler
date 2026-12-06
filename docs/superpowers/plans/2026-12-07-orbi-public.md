# Orbi for the Public Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Orbi answers only the real Kepler app, stops at 5 USD a month, gives each person 30 messages a month, and sends nothing before the person agrees.

**Architecture:** The server (Hono on Cloud Run, counts in Firestore) gains an app check (Play Integrity) that runs first, then new limits, then Gemini, whose token use is added to a money counter. The app sends every Orbi request through one function, `orbiPost`, which refuses when Orbi is off and attaches the app-check token.

**Tech Stack:** Expo SDK 58, `@expo/app-integrity`, expo-crypto; Hono, Firestore, google-auth-library, `@google/genai`; Terraform.

**Spec:** `docs/superpowers/specs/2026-12-07-orbi-public-design.md`

## Global Constraints

- The Gemini key never leaves the server; never read or print `server/.env`. No request body is ever logged.
- If a check or a count can't be done, Orbi refuses (fail closed).
- Budget: 5 USD a month and 1 USD a day, counted in micro-dollars (tokens × USD per 1M tokens, rounded up).
- Prices (USD per 1M tokens, input / output including thinking): `gemini-3.8-flash` 1.50 / 7.50; `gemini-3.5-flash-lite` 0.30 / 2.50.
- 30 messages a month per install; 1 Home line a day per install; 20 requests a minute per install. Months, days and minutes in Philippine time (UTC+8, no DST).
- Android package `com.chimkenchrls.kepler`; Google Cloud project number `546947301549`; EAS signing certificate (base64url SHA-256) `esPnRuRGsyn6XuGip9eekKMVACdhlQiQ_iQhQiIOAV4`.
- App-check header: `x-integrity-token`. `requestHash` = lowercase hex SHA-256 of `` `${installId}\n${path}\n${body}` `` as UTF-8, where body is the exact text sent.
- `src/orbi/protocol.ts` holds types only (the server's Docker image doesn't contain it).
- Install app packages with `npx expo install`. Read the SDK 58 docs before touching an Expo API (AGENTS.md).
- Smallest change that works; match the surrounding code's style. Commit messages carry no co-author or "Generated with" lines. Don't push, deploy, or start an EAS build.
- Before each commit: for app changes `npx tsc --noEmit`, `npx expo lint`, `npm test`; for server changes `npm --prefix server run typecheck`, `npm --prefix server test`.

## Review Focus

- A Firestore counter that expires early resets the budget: the month's money counter must live 40 days (Task 1).
- Counters left by the old server this month must not eat the new 30: use new key prefixes (Task 1).
- A failed Gemini call gives the message back once, to the month it was taken from (Task 1).
- A junk token is a refusal (403); Google being down or over quota is a 503, never a pass (Task 2).
- The currently installed development build has no app-integrity native module, and some phones have no Google Play: the app must not crash or hang (Task 3).

---

### Task 1: Server: the budget and 30 messages

**Files:**
- Modify: `server/src/limits.ts`, `firestoreStore.ts`, `gemini.ts`, `app.ts`, `main.ts`, and `src/orbi/protocol.ts`
- Test: `server/src/limits.test.ts`, `firestoreStore.test.ts`, `app.test.ts`, new `gemini.test.ts`

**Interfaces (produces):**

```ts
// protocol.ts
export type Messages = { left: number; of: number };
export type ChatResponse = { history: unknown[]; turn: Turn; messages: Messages };  // was without messages
export type Refusal = { text: string; messages?: Messages };
// limits.ts
export type CountStore = { get(key: string): Promise<number>; add(key: string, by: number): Promise<number> }; // add returns the new count
export type Kind = 'message' | 'lookup' | 'read' | 'line';
type Started =
  | { ok: true; messages: Messages; giveBack(): Promise<void> }
  | { ok: false; reason: 'minute' | 'budgetMonth' | 'budgetDay' | 'messages' | 'line'; messages?: Messages };
createLimits(store, now, caps?): { start(installId: string, kind: Kind): Promise<Started>; spend(microDollars: number): Promise<void> }
// gemini.ts
export const PRICES: Record<string, { in: number; out: number }>;
export function costOf(price: { in: number; out: number }, usage?: { total_input_tokens?: number; total_output_tokens?: number; total_thought_tokens?: number; total_tool_use_tokens?: number }): number; // micro-dollars
export function geminiModel(name: string, spend: (microDollars: number) => Promise<void>): Model; // throws on a name not in PRICES
```

`chatTurn` keeps returning history and turn only; the `/chat` route adds `messages`.

Counter keys (first letter sets the Firestore lifetime): `n:{id}:{minute}` 2 min; `s:{id}:{month}` messages, 40 days; `h:{id}:{day}` Home lines, 2 days; `c:{month}` money, 40 days; `d:{day}` money, 2 days. `s`, `h` and `c` are new on purpose: the old `m:` counts must not carry over.

`start` order: minute, month's money (refuse when `>= 5_000_000`), day's money (`>= 1_000_000`), then by kind: `message` adds 1 to `s` and refuses past 30 (with `messages: { left: 0, of: 30 }`); `read` refuses when `s` is already 30 or more, without adding; `line` adds 1 to `h` and refuses past 1; `lookup` adds nothing. `giveBack` undoes the add it made (message or line), on the same key; otherwise it does nothing.

- [ ] **Step 1: Failing limits tests.** Cover: the 21st request in a minute → `minute`; messages 1–30 ok with `left` 29 down to 0, 31st → `messages` with left 0, and 30 again at `2026-12-31T16:00:00Z` (Jan 1 in Manila) but still refused at `2026-12-31T15:59:00Z`; `read` and `lookup` don't use messages, and `read` is refused with none left while `lookup` isn't; `giveBack` returns the message, even when `now` has moved to the next month; a second `line` the same Manila day → `line`, and it uses no message; `spend(5_000_000)` → `budgetMonth` for every kind, lifted next month; `spend(1_000_000)` → `budgetDay`, lifted next Manila day.
- [ ] **Step 2:** Run `npm --prefix server test`; expect failures. Implement `limits.ts` (Manila time = now + 8 h, then `toISOString()` slices) and `memoryStore`.
- [ ] **Step 3: Firestore store.** Extend its tests: `get` of a missing key is 0; `add(key, -1)` undoes; lifetimes for all five prefixes. Implement.
- [ ] **Step 4: Gemini cost.** Test: `costOf({ in: 1.5, out: 7.5 }, { total_input_tokens: 1000, total_output_tokens: 100, total_thought_tokens: 50 })` is 2625; missing usage costs 10_000; a fractional result rounds up; `geminiModel('nope', …)` throws. Input counts input + tool-use tokens, output counts output + thought tokens. `geminiModel` awaits `spend` before returning, so a failed count fails the request. Check the SDK's `Usage` comments.
- [ ] **Step 5: Routes.** `/chat` kind is `message` when `body.message` is non-empty, else `lookup`; `/read` is `read`; `/home-line` is `line`. A model failure calls `giveBack()` (its own failure only logged) and still answers 502. Refusals are 429 with `{ text, messages? }`:
  - `minute`: `Whoa, slow down a little. Try again in a minute.`
  - `budgetMonth`: `I've used up my budget this month. I'm back on the 1st!`
  - `budgetDay`: `I'm resting for today. Try again tomorrow.`
  - `messages`: `That's all 30 messages for this month. I'm back on the 1st! You can still add entries with +.`
  - `line`: `One line a day.`

  Tests: each refusal's status and body; a chat reply carries `messages`; the kind passed per route (including a look-up round); a throwing model gives back once; a counting error is still 503 with the model not called. `main.ts` wires it, model name from `GEMINI_MODEL ?? 'gemini-3.8-flash'`.
- [ ] **Step 6:** Server typecheck and tests pass, and the app's `npx tsc --noEmit` and `npm test` (protocol changed; fix any app fixtures). Commit `Orbi server: 5 USD budget and 30 messages a month`.

### Task 2: Server: only the real app

**Files:**
- Create: `server/src/appCheck.ts`, `server/src/appCheck.test.ts`
- Modify: `server/src/app.ts`, `app.test.ts`, `main.ts`, `server/package.json` (add `google-auth-library`, already installed through Firestore), `infra/main.tf`, `infra/README.md`

**Interfaces (produces):**

```ts
// appCheck.ts
export type Payload = { requestDetails?: {...}; appIntegrity?: {...}; deviceIntegrity?: {...} }; // what Google returns, all optional
export type Decode = (token: string) => Promise<Payload | null>; // null = Google says the token is junk; throws = couldn't ask
export type AppCheck = (req: { token: string; installId: string; path: string; body: string }) => Promise<boolean>;
export function createAppCheck(decode: Decode, certs: string[], now: () => Date): AppCheck;
export const googleDecode: () => Decode;
// app.ts
createApp(deps: { model: Model; limits: …; appCheck: AppCheck })
```

- [ ] **Step 1: Failing tests** for `createAppCheck` with a fake `decode`. One good payload passes: `requestDetails { requestPackageName, requestHash, timestampMillis: '…' }`, `appIntegrity { appRecognitionVerdict: 'UNRECOGNIZED_VERSION', certificateSha256Digest: [cert + '='] }`, `deviceIntegrity { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] }`. Each of these alone is refused: empty token (decode not called), `null`, `{}`, wrong package, a hash for another body / path / install ID, 5 min old or older, more than 1 min in the future, missing or non-numeric timestamp, unknown certificate, `UNEVALUATED`, no device verdict, only `MEETS_BASIC_INTEGRITY`. `PLAY_RECOGNIZED` passes. A throwing `decode` throws. Certificates compare with `=` padding stripped.
- [ ] **Step 2: Implement.** `googleDecode`: POST `https://playintegrity.googleapis.com/v1/com.chimkenchrls.kepler:decodeIntegrityToken`, body `{ integrity_token }`, through google-auth-library's `GoogleAuth({ scopes: ['https://www.googleapis.com/auth/playintegrity'] })`, 10 s timeout; the payload is the response's `tokenPayloadExternal`. HTTP 400 → `null`; anything else that isn't 2xx throws. Check these against Google's REST reference (`https://developers.google.com/android-publisher` is not it; look for the Play Integrity API v1 `decodeIntegrityToken` page). On refusal log only which check failed and, for a certificate mismatch, the digest; never the token or body.
- [ ] **Step 3: Route.** After the body and shape checks and before `limits.start`, call `appCheck` with the raw text. False → 403 `Orbi only works in the official Kepler app, on a phone with Google Play.`; throws → 503 `I can't check the app right now. Try again in a bit.` Tests: both, with limits and model not called; the exact body, path and header reach it.
- [ ] **Step 4: `main.ts`.** On Cloud Run (`K_SERVICE` set) use `googleDecode` and `ORBI_APP_CERTS` (comma-separated); exit 1 with a clear message if it's empty. Locally, always pass. Test like the existing missing-key test: `K_SERVICE=x`, a dummy `GEMINI_API_KEY`, no `ORBI_APP_CERTS` → exit 1.
- [ ] **Step 5: Terraform.** Add `playintegrity.googleapis.com` to the APIs, env `ORBI_APP_CERTS` with the EAS certificate and a comment that Google Play's gets added in project 3; update the "no login" comment above the public invoker. Run `terraform -chdir=infra fmt -check` and `validate`. Never `plan` or `apply`. One paragraph in `infra/README.md`.
- [ ] **Step 6:** Checks pass; commit `Orbi server: only answer the real Kepler app`.

### Task 3: App: one guarded way to reach Orbi

**Files:**
- Create: `src/orbi/appCheck.ts`, `src/orbi/appCheck.test.ts`, `src/orbi/messages.ts`, `src/orbi/messages.test.ts`, `src/db/orbi.test.ts`
- Modify: `src/orbi/client.ts` + test, `src/db/orbi.ts`, `src/db/settings.ts`, `src/prefs.tsx`, `src/app/orbi.tsx`, `src/components/OrbiCard.tsx`, `src/orbi/homeLine.ts` + test, `package.json` (`npx expo install @expo/app-integrity`)

**Interfaces (produces):**

```ts
// orbi/appCheck.ts
export function appCheckToken(installId: string, path: string, body: string): Promise<string | null>; // never throws, at most 10 s
// orbi/client.ts
export function makePost(installId: string, onMessages?: (m: Messages) => void): Post;
// orbi/messages.ts: what's saved in the setting 'orbi_messages', as JSON
export type SavedMessages = Messages & { month: string };             // month: 'YYYY-MM'
export function parseMessages(raw: string | null, month: string): Messages | null; // null when malformed or another month's
// db/orbi.ts
export function orbiPost(db: SQLiteDatabase, onMessages?: (m: Messages) => void): Post; // the only way the app reaches Orbi
// settings.ts: new keys 'orbi' ('on' | 'off') and 'orbi_messages'
// prefs.tsx: Values gains `orbi: boolean` (default false), Prefs gains setOrbi(on: boolean): Promise<void>
```

- [ ] **Step 1: `appCheckToken`.** Tests with `@expo/app-integrity` and `expo-crypto` mocked: passes project number `546947301549` to prepare and the hash of `` `${installId}\n${path}\n${body}` `` to request; prepares only once for two calls; when a request fails, prepares again and retries once, then gives `null`; a rejected prepare isn't remembered; a missing native module gives `null`; a request that never settles gives `null` after 10 s. Import the package lazily inside the function (`await import` or `require`), because importing it throws on a build without its native code.
- [ ] **Step 2: `makePost`.** The exact string sent is the one hashed; header `x-integrity-token` only when there is a token; `onMessages` is called when a reply or refusal has `messages`. The timeout still covers the fetch. Change the can't-connect text to `I can't connect right now. Check your internet and try again.` and its test.
- [ ] **Step 3: `orbiPost`.** Each call: if the setting `orbi` isn't `'on'`, return `{ ok: false, text: 'Orbi is off.' }` with no fetch, no token and no install ID made; otherwise `makePost`, saving `messages` with the phone's current month to `orbi_messages` (a failed save is ignored) and passing it on. Test on/off with `./settings` mocked. Use it in `orbi.tsx` and `OrbiCard.tsx`; `makePost` and `getInstallId` are then used only in `src/db/orbi.ts` (unexport `getInstallId`).
- [ ] **Step 4:** `prefs.orbi` / `setOrbi`, same on/off pattern as `hideBalances`. `homeLine.ts` `DAILY_CAP = 1`; update its tests. `OrbiCard` fetches nothing while `prefs.orbi` is false. (Until Task 4, Orbi can't be turned on; that's expected.)
- [ ] **Step 5:** Checks pass; commit `Orbi: one guarded way out of the app, with the app check`.

### Task 4: App: asking first, messages left, and the public wording

**Files:**
- Create: `src/components/OrbiAsk.tsx`, `src/components/OrbiAsk.test.tsx`
- Modify: `src/app/orbi.tsx`, `src/components/OrbiCard.tsx`, `src/app/settings/preferences.tsx`, `src/app/settings/about.tsx`, `src/db/settings.ts`, `site/privacy.html`, `site/index.html` (only if it contradicts)

**Interfaces (consumes):** `usePrefs().orbi` / `setOrbi`, `orbiPost(db, onMessages)`, `parseMessages`, settings key `orbi_messages`, `Messages`.

- [ ] **Step 1: `OrbiAsk`.** `OrbiScreen` renders `<OrbiAsk />` while `prefs.orbi` is false, else the chat (split so the chat's hooks don't run before). It's a `Screen` with the chat's header, Orbi, the text below, a `Pill` `I'm 18+, turn on Orbi` (calls `setOrbi(true)`) and a quieter `Not now` (`router.back()`). Text, exactly:

  > Hi! I'm Orbi.
  > To help you, I send these to Google Gemini:
  > - your name, balances, budget and spending totals
  > - any entries I look up
  > - what you type, say or photograph for me
  >
  > I also do this once a day to write my line on Home.
  > Kepler's server doesn't keep any of it.
  > Orbi is for people 18 and over.

  Test: renders the text; each button does only its own thing.
- [ ] **Step 2: Chat.** Remove the `INTRO` message and the `orbi_intro_seen*` keys. Above the text box, muted small text `12 of 30 messages left this month` (`1 of 30 messages left this month` is fine), from `parseMessages(saved, monthOf(today()))` on open and `onMessages` after; nothing when null. Grow `BAR` to fit. The permission message says `Kepler` instead of `Expo Go`.
- [ ] **Step 3: Home card.** While `prefs.orbi` is false: the same `Tile` with a happy Orbi and `Meet Orbi, your money helper`, opening `/orbi`.
- [ ] **Step 4: Preferences.** An Orbi section like Hide balances, On / Off chips. On while off: `router.push('/orbi')` (it asks there). Off: `setOrbi(false)`. Hint: `Your money helper. When it's off, nothing is sent to Google.`
- [ ] **Step 5: Wording.** About's "Your data": `Everything stays on this phone unless you turn on Orbi. Then your name, balances, budget, spending totals and any entries it looks up go to Google Gemini to answer you, and so do the messages, voice notes and photos you send it. Kepler's server keeps none of them. No account. Backups go only where you send them.` `site/privacy.html`: nothing is sent until Orbi is turned on; it can be turned off in Settings → Preferences; the Home line is once a day (three places); each request also includes a Google Play check that this is the real app on a genuine phone, so Google sees that; the server keeps message counts per random ID and the total spent on Gemini, for about 40 days. Keep the date (7 December 2026) and the page's style. No `Expo Go` or `Wi-Fi` wording left in the app's user-facing Orbi text.
- [ ] **Step 6:** Checks pass; commit `Orbi: ask before sending anything, show messages left`.

### Task 5: The cheaper model, and docs

**Files:**
- Create: `server/eval/taglish.ts` (plus an `eval` script in `server/package.json`, outside `npm test` and the Docker image)
- Modify: `infra/main.tf` and `server/src/main.ts` (only if switching), `docs/vision.md`, `CLAUDE.md`, `GLOSSARY.md` (the Orbi entry only if wrong), `server/README.md`

- [ ] **Step 1:** `eval/taglish.ts`: about 20 realistic messages (single, multi-item, GCash/Maya/bank Accounts, transfers with a fee, income, "kahapon", number words, typos, and 3 questions that must not propose entries), each with the expected entries' kind, amount, Category, Account(s), date and fee. A fixed Summary with Kepler's seeded Category names and Accounts Cash, GCash, Maya, BPI. Runs each through `chatTurn` with `geminiModel(name, spend)` for the model names given as arguments, and prints pass/fail per message, the score, micro-dollars and median seconds. Where a message doesn't settle a field, don't check that field.
- [ ] **Step 2:** Run it for both models: `npm --prefix server run eval -- gemini-3.8-flash gemini-3.5-flash-lite` (uses `server/.env` through `--env-file`; never open that file). Run it twice. Report the scores.
- [ ] **Step 3:** If Flash-Lite's total over both runs is at least Flash's, switch `GEMINI_MODEL` in `infra/main.tf` and the default in `main.ts`. Otherwise keep Flash.
- [ ] **Step 4:** `docs/vision.md`: in Public launch, replace the claim that a downloaded APK fails Play Integrity with what was built; a Decided entry for Orbi for the public (2026-12-07) linking the spec; remove the answered launch questions (asking first, privacy wording) and the model question with the result; keep 18-and-over for the Play listing and the privacy contact. `CLAUDE.md`: Orbi for the public built, Next: store-ready. `server/README.md`: the eval command, and that a local server skips the app check.
- [ ] **Step 5:** Checks pass; commit `Orbi: compare Gemini models on Taglish, update docs`.

### Task 6: Try it on the phone (main session, with the user)

- [ ] **Step 1:** `npx eas-cli@latest build --profile development --platform android`; the user installs it over the current one (data stays) and starts the dev server.
- [ ] **Step 2:** With the user's yes: `npm run deploy` (needs a clean tree). Check that a plain `curl` to `/chat` gets 403.
- [ ] **Step 3:** The user turns on Orbi, sends a message, a voice note and a photo, and sees the count go down; checks Not now, Off, and the Home card. If the app check refuses the real app, read the Cloud Run log's reason and fix, or roll back to the previous image.
- [ ] **Step 4:** Record the result in `docs/vision.md`; ask before merging and pushing.
