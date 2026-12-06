# Orbi voice and scanning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user log through Orbi by holding a mic button or snapping a GCash/Maya screen or receipt, ending in the existing proposal cards.

**Architecture:** A new server route `/read` turns one voice note or photo into text with a single Gemini call (no summary, no history). The app shows that text in the user's bubble and sends it through the existing `sendToOrbi` chat flow as if typed, so chat, look-ups and proposals are unchanged.

**Tech Stack:** Hono + `@google/genai` Interactions API (server, `node --test`); Expo SDK 58, `expo-audio`, `expo-image-picker`, `expo-file-system` (app, Jest via `jest-expo`).

**Spec:** `docs/superpowers/specs/2026-12-06-orbi-voice-scanning-design.md` (extends `docs/superpowers/specs/2026-12-05-orbi-design.md`).

## Global Constraints

- Expo Go only. Add packages with `npx expo install`, never `npm install`, in the app.
- Before writing any Expo API call, check it against `https://docs.expo.dev/versions/v58.0.0/sdk/audio/`, `.../imagepicker/` and `.../filesystem/` (per `AGENTS.md`).
- Audio is `.m4a` (AAC), never Android `RecordingPresets.LOW_QUALITY` (3GP/AMR, which Gemini rejects). Mono is enough.
- Voice notes stop themselves at **60 seconds**; a press under **500 ms** is ignored with the hint "Hold to talk".
- `/read` body cap **10 MB** (`10_000_000` chars); `/chat` keeps **200 KB**.
- App timeout for `/read` **90 s**; `/chat` and `/home-line` keep 30 s.
- Never log request bodies, audio, images or the read text (server or app). Audio and images are not stored anywhere; the chat keeps the photo's local URI only while it's open.
- No Gemini key in the app, tests or CI. Tests mock the model and `fetch`.
- A receipt becomes one card for its total. No duplicate detection.
- Run `npx expo lint`, `npx tsc --noEmit`, `npm test` (app) and `cd server && npm test && npm run typecheck` before calling a task done.

## Review Focus

1. **Mic or camera permission refused**: Orbi says in a line how to allow it in the phone's settings; nothing crashes. (Task 3 `media.test.ts`, manual check in Task 4.)
2. **Picker cancelled**: nothing happens, with no bubble and no request. (Task 3 `media.test.ts`.)
3. **`/read` fails (offline, timeout, 429)**: only Orbi's worried line appears, and the typed caption stays in the box so it isn't lost. (Task 2 test for failure text; Task 3 keeps the caption until success; manual check in Task 4.)
4. **Nothing readable** (silence, a selfie, a blur): the user sees "I couldn't make that out. Try again?" and `/chat` is not called. (Task 2 test.)
5. **Pressing 🎤 or 📷 while Orbi is busy**: both buttons are disabled while `waiting`, so no second upload starts. (Task 3, manual check in Task 4.)

---

### Task 1: The `/read` route on the server

**Files:**
- Modify: `src/orbi/protocol.ts` (add types)
- Create: `server/src/read.ts`, `server/src/read.test.ts`
- Modify: `server/src/prompt.ts` (read tool and instructions; scan rules in `SYSTEM`)
- Modify: `server/src/app.ts` (per-route body cap; `/read` route)
- Test: `server/src/app.test.ts`

**Interfaces:**
- Produces, in `src/orbi/protocol.ts`:
  - `export type ReadRequest = { kind: 'voice' | 'photo'; mimeType: string; data: string }` (`data` is base64)
  - `export type ReadResponse = { text: string }` (`''` = nothing usable)
- Produces, in `server/src/read.ts`: `export async function readMedia(model: Model, req: ReadRequest): Promise<ReadResponse>`
- Produces, in `server/src/prompt.ts`: `READ_TOOL: Tool`, `READ_VOICE: string`, `READ_PHOTO: string`
- Route: `POST /read`, body `ReadRequest`, answers `ReadResponse`, or `{ text }` with 400/429/502/503 like `/chat`.

- [x] **Step 1: Write the failing tests in `server/src/read.test.ts`**

Use a fake `Model` that records the request it gets and returns a `read` call:

```ts
test('voice goes to Gemini as inline audio with the voice instruction, no summary', ...)
  // await readMedia(model, { kind: 'voice', mimeType: 'audio/m4a', data: 'QUJD' })
  // seen.system === READ_VOICE; seen.tools deep-equals [READ_TOOL]
  // seen.input[0].type === 'user_input'
  // seen.input[0].content contains { type: 'audio', data: 'QUJD', mime_type: 'audio/m4a' }
  // JSON.stringify(seen.input) does not include 'Numbers now'
test('photo goes as inline image with the photo instruction', ...)
  // { kind: 'photo', mimeType: 'image/jpeg', data: 'QUJD' } → content has { type: 'image', data: 'QUJD', mime_type: 'image/jpeg' }; seen.system === READ_PHOTO
test('audio/mp4 and audio/x-m4a are sent as audio/m4a', ...)
test('returns the read text, trimmed', ...)
  // model returns read({ text: '  pamasahe 40  ' }) → { text: 'pamasahe 40' }
test('no read call or blank text gives empty text', ...)
  // steps: [] → { text: '' };  read({ text: '   ' }) → { text: '' }
```

- [x] **Step 2: Run them and see them fail**

Run: `cd server && node --test src/read.test.ts`
Expected: FAIL, cannot find `./read.ts`.

- [x] **Step 3: Add the types to `src/orbi/protocol.ts`, then `READ_TOOL`, `READ_VOICE`, `READ_PHOTO` to `server/src/prompt.ts`, then `readMedia` in `server/src/read.ts`**

- `READ_TOOL`: `{ type: 'function', name: 'read', description: 'Give what you heard or read. Empty text if nothing usable.', parameters: { type: 'object', properties: { text: str }, required: ['text'] } }`. The model wrapper forces `tool_choice: 'any'`, so a tool is how plain text comes back, matching `homeLine`.
- `READ_VOICE`: write down exactly what was said, Taglish kept as spoken, number words as digits ("pamasahe kwarenta" → "pamasahe 40"). Don't answer, translate or add anything. Empty text for silence or noise.
- `READ_PHOTO`: one line: what it is (GCash payment, Maya payment, received money, Send Money, Cash In, bank transfer, receipt), which way the money went (out, in, or moved), the other side (who was paid, who sent it, or the source and destination app or bank), the total, any fee, the date as YYYY-MM-DD if shown, and the payment method if shown (GCash, Maya, a bank's name, card, cash). The total only, not line items. Empty text if it isn't a payment screen or receipt, or can't be read.
- `readMedia`: one `model()` call, input `[{ type: 'user_input', content: [{ type: 'text', text: 'Read this.' }, { type: kind === 'voice' ? 'audio' : 'image', data, mime_type }] }]`. Map `audio/mp4` and `audio/x-m4a` to `audio/m4a`. Text comes from the first `function_call` named `read`.

- [x] **Step 4: Add the scan rules to `SYSTEM` in `server/src/prompt.ts`**

Append after the existing lines, verbatim in meaning:

```
A message starting with [Photo] is Kepler's reading of a payment screen or receipt the user scanned; propose one entry for its total.
GCash or Maya payment: that Account. Paper receipt with no payment method: Cash. Card: the user's bank Account if there is exactly one, else the closest Account name.
Money in: income to that Account. Money moved between two of the user's own Accounts (Cash In from a bank, a transfer to their own GCash): a transfer, with the fee if shown. Money sent to another person: an expense.
Use the date from the photo when there is one, else today.
```

- [x] **Step 5: Run the read tests and see them pass**

Run: `cd server && node --test src/read.test.ts`
Expected: PASS.

- [x] **Step 6: Write the failing route tests in `server/src/app.test.ts`**

Reuse `make`, `post`, `id`. Add a model returning `read({ text: 'GCash payment: ₱250 to Jollibee' })`.

```ts
const read = { kind: 'photo', mimeType: 'image/jpeg', data: 'QUJD' };
test('read returns the text', ...)                         // 200, { text: 'GCash payment: ₱250 to Jollibee' }
test('read accepts bodies over the chat cap', ...)         // data: 'A'.repeat(300_000) → 200
test('read refuses bodies over 10 MB', ...)                // data: 'A'.repeat(10_000_001) → 400 { text: 'That request is too big.' }
test('read refuses unknown kinds and types', ...)
  // kind: 'video' → 400; mimeType: 'application/pdf' → 400; voice with 'image/jpeg' → 400; data: '' → 400
  // the 400 text for a bad type is 'I can only read photos and voice notes.'
test('read is limited like chat', ...)                     // make(model, 'minute') → 429 with the minute text
test('chat still refuses bodies over 200 KB', ...)         // keep the existing assertion passing
```

Allowed types: voice `audio/m4a`, `audio/mp4`, `audio/x-m4a`, `audio/aac`; photo `image/jpeg`, `image/png`, `image/webp`, `image/heic`.

- [x] **Step 7: Run them and see the new ones fail**

Run: `cd server && node --test src/app.test.ts`
Expected: the `read …` tests FAIL with 404; the old tests pass.

- [x] **Step 8: Add `maxBody` to the shared gate and the `/read` route in `server/src/app.ts`**

`guarded(run, check, maxBody = MAX_BODY)`. `/read` passes `10_000_000` and a check for kind, type allowlist and a non-empty string `data`, then runs `readMedia(deps.model, body as ReadRequest)`.

- [x] **Step 9: Run all server checks**

Run: `cd server && npm test && npm run typecheck`
Expected: all pass, no type errors.

- [x] **Step 10: Commit**

```bash
git add src/orbi/protocol.ts server/src/read.ts server/src/read.test.ts server/src/prompt.ts server/src/app.ts server/src/app.test.ts
git commit -m "Orbi server: /read turns a voice note or photo into text"
```

---

### Task 2: Reading in the app's Orbi client

**Files:**
- Modify: `src/orbi/client.ts` (`/read` path, 90 s timeout)
- Create: `src/orbi/read.ts`, `src/orbi/read.test.ts`
- Modify: `src/orbi/chat.ts` (`ChatMessage.image`)
- Test: `src/orbi/client.test.ts`

**Interfaces:**
- Consumes: `ReadRequest`, `ReadResponse` from Task 1.
- Produces:
  - `Post` path union becomes `'/chat' | '/home-line' | '/read'`.
  - `export async function readMedia(post: Post, media: ReadRequest): Promise<{ ok: true; text: string } | { ok: false; text: string }>` in `src/orbi/read.ts`
  - `export function photoMessage(reading: string, caption: string): string` in `src/orbi/read.ts`
  - `export const UNREADABLE = "I couldn't make that out. Try again?"`
  - `ChatMessage` gains `image?: string` (a local file URI).

- [x] **Step 1: Write the failing tests in `src/orbi/read.test.ts`**

```ts
it('returns the text the server read')        // post resolves { ok: true, data: { text: 'pamasahe 40' } } → { ok: true, text: 'pamasahe 40' }; post called with ('/read', media)
it('says it could not make it out when the text is empty')  // data: { text: '' } → { ok: false, text: UNREADABLE }
it('passes failures through')                 // post resolves { ok: false, text: 'Whoa, slow down a little. Try again in a minute.' } → same
it('builds the photo message with and without a caption')
  // photoMessage('GCash payment: ₱250 to Jollibee, 2026-12-04', '') === '[Photo] GCash payment: ₱250 to Jollibee, 2026-12-04'
  // photoMessage('Receipt: ₱1,240 at SM', '  half nito kay Mama ') === '[Photo] Receipt: ₱1,240 at SM\nNote from me: half nito kay Mama'
```

In `src/orbi/client.test.ts` add:

```ts
it('gives /read 90 seconds before timing out')  // jest fake timers; fetch never resolves until aborted;
  // advancing 30_000 ms has not aborted '/read'; advancing to 90_000 ms resolves { ok: false, text: 'Orbi is taking too long. Try again?' }
```

- [x] **Step 2: Run them and see them fail**

Run: `npx jest src/orbi`
Expected: FAIL, cannot find `./read`; the timeout test fails at 30 s.

- [x] **Step 3: Implement `src/orbi/read.ts`, the path-based timeout in `src/orbi/client.ts`, and `image?: string` on `ChatMessage`**

- [x] **Step 4: Run them and see them pass**

Run: `npx jest src/orbi && npx tsc --noEmit`
Expected: PASS, no type errors.

- [x] **Step 5: Commit**

```bash
git add src/orbi/client.ts src/orbi/client.test.ts src/orbi/read.ts src/orbi/read.test.ts src/orbi/chat.ts
git commit -m "Orbi app: read voice notes and photos through the server"
```

---

### Task 3: Mic and camera in Orbi's chat

**Files:**
- Modify: `package.json`, `package-lock.json`, `app.json` (via `npx expo install expo-audio expo-image-picker`)
- Create: `src/orbi/media.ts`, `src/orbi/media.test.ts` (photo picking and file reading)
- Create: `src/orbi/useVoice.ts` (recording hook)
- Modify: `src/app/orbi.tsx` (bar, flow, bubbles, intro)
- Modify: `src/db/settings.ts` (`SettingKey` adds `'orbi_intro_seen_2'`)
- Modify: `src/app/settings/about.tsx` ("Your data" text)

**Interfaces:**
- Consumes: `readMedia`, `photoMessage`, `ChatMessage.image` from Task 2; `ReadRequest` from Task 1.
- Produces:
  - `export async function pickPhoto(source: 'camera' | 'library'): Promise<{ uri: string; data: string; mimeType: string } | 'denied' | null>` in `src/orbi/media.ts` (`null` = cancelled; `mimeType` defaults to `'image/jpeg'`; picker `quality: 0.5`, `base64: true`, `mediaTypes: ['images']`)
  - `export async function fileToBase64(uri: string): Promise<string>` in `src/orbi/media.ts` (reads with `expo-file-system`'s `File`, then deletes the file)
  - `export function useVoice(onRecorded: (data: string) => void): { recording: boolean; seconds: number; start(): Promise<'ok' | 'denied'>; finish(): Promise<'sent' | 'short'>; cancel(): Promise<void> }` in `src/orbi/useVoice.ts`

- [x] **Step 1: Install the two modules and add their config**

Run: `npx expo install expo-audio expo-image-picker`
In `app.json` plugins add `["expo-audio", { "microphonePermission": "Allow Kepler to hear what you tell Orbi." }]` and `["expo-image-picker", { "cameraPermission": "Allow Kepler to scan receipts and payment screens.", "microphonePermission": false }]`. Expo Go ignores these; the development build will need them.

- [x] **Step 2: Write the failing tests in `src/orbi/media.test.ts`**

`jest.mock('expo-image-picker')` and `jest.mock('expo-file-system')`.

```ts
it('returns null when the picker is cancelled')        // launchImageLibraryAsync → { canceled: true, assets: null } → null
it('returns denied when camera permission is refused')  // requestCameraPermissionsAsync → { granted: false } → 'denied'; launchCameraAsync not called
it('returns the photo as base64 with its type')        // assets: [{ uri: 'file:///a.jpg', base64: 'QUJD', mimeType: undefined }] → { uri: 'file:///a.jpg', data: 'QUJD', mimeType: 'image/jpeg' }
it('asks the picker for compressed base64 images')     // launch called with expect.objectContaining({ base64: true, quality: 0.5, mediaTypes: ['images'] })
it('reads a recording as base64 and deletes it')       // File mock: base64() → 'QUJD'; result 'QUJD'; delete called once
```

- [x] **Step 3: Run them and see them fail**

Run: `npx jest src/orbi/media.test.ts`
Expected: FAIL, cannot find `./media`.

- [x] **Step 4: Implement `src/orbi/media.ts`**

Check the v58 image picker and file system docs for exact names first (Global Constraints).

- [x] **Step 5: Run them and see them pass**

Run: `npx jest src/orbi/media.test.ts`
Expected: PASS.

- [x] **Step 6: Implement `useVoice` in `src/orbi/useVoice.ts`**

- Recorder: `useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 })` (check fields in the v58 audio docs). Before recording: `requestRecordingPermissionsAsync()`, then `setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })`, `prepareToRecordAsync()`, `record()`.
- `seconds` comes from `useAudioRecorderState(recorder).durationMillis`.
- `finish()`: stop; under 500 ms → delete the file, return `'short'`; else `onRecorded(await fileToBase64(recorder.uri))`, return `'sent'`.
- At 60 s it calls `finish()` itself.
- `cancel()`: stop and delete the file.

- [x] **Step 7: Change `src/app/orbi.tsx`**

- Split the body of `send()` after the user bubble into `ask(message: string)`: the `sendToOrbi` call, history, Orbi's message, and the `waiting` flag. Typed send keeps its behaviour.
- New `readThenAsk(media: ReadRequest, image?: string)`: sets `waiting`, calls `readMedia(makePost(installId), media)`. On failure, push Orbi's worried line and **keep the box's text**. On success, push `{ from: 'you', text: reading, image }`. For a photo, clear the box and `ask(photoMessage(reading, caption))`; for voice, `ask(reading)`.
- Bar: `[📷]  Input  [🎤 or Send]`, using `lucide-react-native` `Camera` and `Mic`. Send shows when the box has text, 🎤 when it's empty. Both are disabled while `waiting`.
- 📷: `Alert.alert('Scan', undefined, [{ text: 'Take photo' }, { text: 'Choose from gallery' }, { text: 'Cancel', style: 'cancel' }])`, then `pickPhoto`. `null` does nothing. `'denied'` pushes Orbi's line "I need the camera for that. You can allow it in your phone's Settings → Apps → Expo Go → Permissions." Caption = the box's text at the time of the tap.
- 🎤: a `Pressable`. `onPressIn` → `start()` (`'denied'` → Orbi's line, same wording with "microphone"). `onPressOut` → if the release point (`nativeEvent.locationX/Y`) is inside the button's measured size, `finish()` (`'short'` → Orbi line "Hold to talk"), else `cancel()`. RN fires `onPressOut` with the finger outside when it slides off, which is the cancel. While recording, the input shows `Listening… 0:07` instead of the text box.
- Your bubble shows `m.image` as an `Image` (about 160 wide, `radii.card`) above the text when set.
- Intro: check and set `'orbi_intro_seen_2'` instead of `'orbi_intro_seen'` (add it to `SettingKey`). New `INTRO`: "Hi! I'm Orbi. To help you, I send your totals, your Category and Account names, and any entries I look up to Google Gemini. Voice notes and photos go there too, just to be read, and aren't kept. Ask me anything, tell me what you spent, or hold 🎤 or tap 📷."

- [x] **Step 8: Update "Your data" in `src/app/settings/about.tsx`**

"Everything stays on this phone, except what Orbi needs to answer you: your totals, your Category and Account names, and any entries it looks up go to Google Gemini. Voice notes and photos you send Orbi go there to be read and aren't kept. No account. Backups go only where you send them."

- [x] **Step 9: Run every app check**

Run: `npx expo lint && npx tsc --noEmit && npm test && npx expo-doctor`
Expected: all pass. `expo-doctor` reports no incompatible versions.

- [x] **Step 10: Commit**

```bash
git add package.json package-lock.json app.json src/orbi/media.ts src/orbi/media.test.ts src/orbi/useVoice.ts src/app/orbi.tsx src/db/settings.ts src/app/settings/about.tsx
git commit -m "Orbi: hold to talk and scan receipts in the chat"
```

---

### Task 4: Deploy and try it on the phone

**Files:**
- Modify: `docs/vision.md` (Decided entry), `CLAUDE.md` (current phase line), `GLOSSARY.md` (add **Scan**)

- [x] **Step 1: Deploy the server**

Run: `npm run deploy`
Expected: a new Cloud Run revision, and `curl -s "$EXPO_PUBLIC_ORBI_URL/health"` prints `ok`.

- [x] **Step 2: Try it in Expo Go with the user (`npx expo start`)**

Expected, each one checked on the phone:
- Holding 🎤 and saying "pamasahe 40, ulam 85" shows that transcript in your bubble, then two cards.
- A quick tap on 🎤 says "Hold to talk"; sliding off while holding sends nothing.
- A GCash payment screenshot gives one Expense card on the GCash Account with the screenshot's date.
- A paper receipt gives one Cash card for the total.
- A "You received" screenshot gives an Income card.
- A selfie gets "I couldn't make that out. Try again?"
- Refusing camera permission gets Orbi's line, not a crash.
- With Wi-Fi and data off, a photo with a caption gets the worried line and the caption is still in the box.
- 🎤 and 📷 do nothing while Orbi shows the thinking face.
- The new intro shows once.

- [x] **Step 3: Record the decision in the docs**

- `docs/vision.md` → Decided: "**Orbi voice and scanning** (2026-12-06): hold to talk or scan a payment screen or receipt; a `/read` route turns it into text that goes through the normal chat; one card per receipt, money in and transfers included; nothing kept. Full design: `docs/superpowers/specs/2026-12-06-orbi-voice-scanning-design.md`."
- `CLAUDE.md` current phase line: Orbi part 2 (voice and scanning) is built; next is Phase 4, then the development build.
- `GLOSSARY.md` under Orbi: "**Scan**: a photo of a payment screen or receipt the user sends Orbi, which reads it into one line and proposes one Entry. The photo is not kept. _Avoid_: OCR, upload."

- [x] **Step 4: Commit**

```bash
git add docs/vision.md CLAUDE.md GLOSSARY.md
git commit -m "Docs: Orbi voice and scanning built"
```
