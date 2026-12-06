# Orbi: voice and scanning (Phase 2, steps 5 and 6)

Decided with the user on 2026-12-06. Builds steps 5 and 6 of `2026-12-05-orbi-design.md`, which this extends; everything there still holds unless changed here.

## Why

Typing "pamasahe 40, ulam 85" is the slowest part of logging. The user wants two faster ways in: **say it** or **snap it**. What they will scan most is **GCash payment screens and paper receipts**, one payment each. All of it ends in Orbi's existing proposal cards, so nothing saves without a tap.

## Goals

- **Voice**: hold the mic button in Orbi's chat, talk, let go. Orbi hears it and answers or proposes Entries, the same as a typed message.
- **Scanning**: take or pick a photo of a GCash/Maya payment screen or a receipt. Orbi proposes the Entry.
- **Money in and money moved, too**: a "You received" screen becomes an Income card; Send Money, Cash In or a bank transfer between the user's own Accounts becomes a Transfer card; sending to someone else is an Expense. *(User's answer.)*
- **See what Orbi heard or read** before saving: the transcript, or a one-line reading of the photo, appears in the chat.
- Works in **Expo Go** (`expo-audio` and `expo-image-picker` are both included in Expo Go for SDK 58, checked in the v58 docs).

## Non-goals

- **Duplicate detection.** Payment screens and receipts are one payment each, so there are no old payments mixed in. A screenshot of transaction history is not a target. *(User's answer.)*
- **Splitting a receipt** into several Entries by Category. A receipt becomes **one card for its total**. *(User's answer.)*
- Several photos at once, PDFs, or videos.
- Keeping audio or images: not on the server, not in the conversation, not on the phone beyond the open chat.
- Speech-to-text on the phone (Expo Go has none; Gemini does the listening).

## Anti-goals

- An Entry saved without the user's tap (unchanged).
- A photo or recording stored anywhere, or written to a log.
- A large upload making every later chat message large: the media goes up once only.
- The Gemini key outside the server (unchanged).

## Approaches

1. **Media inside the chat request.** The app attaches the audio or photo to the normal `/chat` call; Gemini reads it and answers in one trip; the server swaps the media for "(photo)" in the returned history. One Gemini call, and Gemini sees the photo next to the summary. But the chat code gets harder (the media must ride along through look-up rounds until the turn ends), and showing "what Orbi heard" needs a new field on Orbi's replies.
2. **Read first, then chat (chosen by the user).** A new `/read` route turns the media into text; the app shows that text and sends it through the existing chat as if typed. One or two seconds slower (two Gemini calls), and Gemini answers from text rather than the photo, which is fine for one card per receipt. In exchange the chat flow, history and look-ups stay as they are, and the transcript comes for free.
3. Upload to Cloud Storage or Gemini's Files API, then send a reference. Ruled out: more infrastructure, and it briefly stores the user's images.

## How it works

```
Voice:  hold 🎤 → record .m4a → POST /read {kind:'voice'} → "pamasahe 40, ulam 85"
        → your bubble shows that text → sendToOrbi(text) as today
Photo:  📷 → camera or gallery → POST /read {kind:'photo', caption} → "GCash payment: ₱250 to Jollibee, 2026-12-04"
        → your bubble shows the photo + that line → sendToOrbi(line + caption) as today
```

### The `/read` route (server)

- Request: `{ kind: 'voice' | 'photo', mimeType, data /* base64 */ }`, behind the same gate as `/chat` (install ID, JSON, limits). Its own size cap, about **10 MB** of body; `/chat` keeps 200 KB.
- Allowed types: `audio/m4a` (also `audio/aac`, `audio/mp4` mapped to `audio/m4a`) for voice; `image/jpeg`, `image/png`, `image/webp`, `image/heic` for photos. Anything else is refused with a line Orbi can say.
- One Gemini call with its own short instruction, no summary and no chat history:
  - **Voice**: write down exactly what was said, Taglish kept as spoken, amounts as digits ("pamasahe kwarenta" → "pamasahe 40"). No answering, no translating.
  - **Photo**: one line: what it is (GCash payment, Maya payment, received money, Send Money, Cash In, bank transfer, receipt), which way the money went (out, in, or moved), the other side (who was paid, who sent it, or the source and destination app or bank), the total, any fee, the date as YYYY-MM-DD if shown, and the payment method if shown (GCash, Maya, a bank's name, card, cash). The total only, not line items.
- The app's timeout for `/read` is longer than the chat's 30 seconds (about 90), since a photo on slow mobile data can take a while to upload. *(Claude's call.)*
- Response: `{ text }`. An empty text means nothing usable (silence, not a receipt, too blurry); the app then shows a worried Orbi line ("I couldn't make that out. Try again?") and does not call `/chat`.
- Never logs the body or the text, same rule as `/chat`.
- Counts against the limits like any request. A voice note or scan is therefore about two requests of the 500 a month (one `/read`, one or more `/chat`), as a typed message with a look-up already is.

### In the chat screen (app)

```
┌──────────────────────────────────────┐
│ [📷]  Ask Orbi, or say what…  [🎤]   │
└──────────────────────────────────────┘
   when the box has text, 🎤 becomes Send
```

- **🎤 Hold to talk.** Recording starts on press and sends on release. Sliding off the button before letting go cancels. A small timer shows while recording; it stops itself at **60 seconds**. A press under about half a second is ignored (an accidental tap) with a hint "Hold to talk".
- **📷 Photo.** Asks "Take photo" or "Choose from gallery". Any text in the box goes with the photo as a caption ("half nito kay Mama") and the box clears.
- **Your bubble**: for voice, the transcript. For a photo, a small copy of the photo with Orbi's reading under it, kept only while the chat is open.
- While `/read` runs, Orbi shows the thinking face, as it does while waiting for `/chat`.
- Microphone or camera permission refused: Orbi says in a line how to allow it in the phone's settings. Never a crash.

### What goes to `/chat`

- Voice: the transcript, exactly as if typed.
- Photo: the reading, plus the caption if any, e.g. `[Photo] GCash payment: ₱250 to Jollibee, 2026-12-04. Note from me: half nito kay Mama`.
- The chat's system instruction gains a few rules for scans: a GCash or Maya payment means that Account; a paper receipt with no payment method means Cash; a card payment means the user's bank Account if there is exactly one, else the closest Account name *(Claude's call)*; money in is Income to that Account; money moved between two of the user's own Accounts (Cash In from a bank, a transfer to their own GCash) is a Transfer, with the fee if shown; money sent to another person is an Expense; use the date from the photo when there is one, else today; one Entry for the receipt total. Matching Account names that don't exist (no "GCash" Account) falls back to how typed logging already handles it.

### Privacy text

- About → "Your data" adds that voice notes and photos go to Google Gemini to be read, and are not kept.
- The chat's intro line mentions voice and photos the same way. The user has already seen the intro (it shows once, gated by the `orbi_intro_seen` setting), so the updated intro is shown once more under a new setting key. *(Claude's call.)*

## Constraints

- Expo Go only: `expo-audio` (recording) and `expo-image-picker` (camera and gallery), installed with `npx expo install`.
- Android `RecordingPresets.LOW_QUALITY` records 3GP/AMR, which Gemini doesn't accept. Use an `.m4a` (AAC) preset; mono at a lower bit rate is enough for speech and keeps a minute under about 0.5 MB.
- Gemini's inline limit is 20 MB per request; the app's own cap (60 s of audio, compressed photos) keeps far under it. Base64 adds about a third.
- Cloud Run already accepts bodies this size; no infrastructure change is expected.

## Left to the builder

- The recording settings (sample rate, bit rate) within ".m4a, mono, good enough for speech".
- Photo compression: the picker's `quality` setting (about 0.5), and whether to resize with an extra Expo Go module if uploads feel slow on mobile data.
- How the `/read` call gets text from Gemini: a one-field tool like `reply` (matching how `homeLine` forces `tool_choice: 'any'`) or plain text.
- Where the recording and picking code lives (a hook or two outside `src/app/`), and the exact hold-to-talk gesture handling.
- Deleting the recording file from the cache after it's read.
- The exact wording of the read instructions and Orbi's lines.
- Tests: server tests for `/read` with Gemini mocked (type allowlist, size cap, empty result, limits); app tests for the read-then-send flow with `post` mocked. No real key or real recordings in tests or CI.
