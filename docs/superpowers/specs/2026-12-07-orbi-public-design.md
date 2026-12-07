# Orbi for the public

Project 2 of the public launch. Decided with the user on 2026-12-07: spend at most ₱300 a month on Orbi, and build the
four parts below. Items marked *(Claude's call)* were not discussed.

## Why

Anyone will be able to download Kepler, and every Orbi reply costs the user money. Today nothing proves a request comes
from Kepler: the server's address is in a public repo and install IDs are free to invent. The ₱300 budget only sends
emails, and the server allows 3,000 requests a day, which could cost about ₱1,500 a day once Google's price for
`gemini-3.8-flash` doubles on 2027-01-01. Orbi also sends money details to Google before asking.

## Goals

1. Only the real Kepler app, on a genuine phone, can use Orbi. Works for the website's APK and for Google Play.
2. Orbi stops by itself when the month's ₱300 (5 USD) is used up.
3. Each person gets 30 messages a month and can see how many are left.
4. Orbi sends nothing until the person agrees, and can be turned off again.

## Non-goals

- Paid plans, login, limits that follow a person to another phone.
- Stopping someone who reinstalls Kepler to get 30 more. They lose their data, and the budget still holds.
- Orbi on phones without Google services (newer Huaweis). The rest of Kepler works there.
- The public APK build, hosting the landing page, the Play listing: project 3.

## Anti-goals

- A bill over ₱300 because a limit failed open. If a check or a count can't be done, Orbi refuses.
- Losing a message from the 30 because Orbi's side failed.

## Approaches

**Proving it's the real app**
- **Play Integrity through `@expo/app-integrity` (picked).** Google tells our server which app, signed with which key,
  on what kind of phone. Works outside Google Play if we check the signing key ourselves instead of "installed from
  Play". (The older note that a downloaded APK fails was wrong.)
- A login: stronger per-person limits, but a wall in front of a free app. Rejected.
- Only the budget limit: simplest, but one abuser could use up everyone's Orbi. Rejected.

**Stopping at ₱300**
- **The server adds up what Gemini reports using (picked)**, and Google AI Studio's monthly spend cap as a backup. Ours
  is immediate and lets Orbi explain; Google's is experimental and about 10 minutes late.
- Only Google's cap: no code, but people would see a plain error. Rejected.
- Counting requests: a long chat costs many times a short one, so it guesses. Rejected.

## How it works

### 1. The real-app check

- Every request carries a Play Integrity token whose `requestHash` is the SHA-256 of the install ID, path and body, so a
  token can't be reused for another request.
- The server decodes it with Google, using Cloud Run's own identity (no new key), and requires: our package name, the
  matching hash, a token under 5 minutes old, a signing certificate on our list, and `MEETS_DEVICE_INTEGRITY`. The list
  has EAS's key now; Google Play's signing key is added in project 3.
- It runs before the counts and before Gemini. Failed check: 403, "Orbi only works in the official Kepler app, on a phone
  with Google Play." Google unreachable: 503, "try again in a bit".
- On only on Cloud Run. A local server skips it.
- The free quota is 10,000 checks a day, far above what ₱300 of Orbi needs.

### 2. The ₱300 limit

- After each Gemini call the server adds its cost (tokens used × the model's price) to this month's and today's totals
  in Firestore, replacing the 3,000-a-day count.
- Over 5 USD this month: "I've used up my budget this month. I'm back on the 1st!" Over 1 USD today *(Claude's call, so
  one bad day can't end the month)*: "I'm resting for today. Try again tomorrow."
- Prices sit in the server's code per model, using the 2027 price for `gemini-3.8-flash`. The server won't start with a
  model it has no price for.
- A few requests already running when the limit hits can go slightly over.

### 3. 30 messages a month

- One message is one thing the person sends: typed, voice or photo. Orbi's look-ups and reading the voice note or photo
  don't count. If Gemini fails on a message, it's given back.
- With none left, voice notes and photos are refused before being read.
- Months and days follow Philippine time, not UTC.
- Replies carry how many are left. The chat shows it above the text box: "12 of 30 messages left this month". The app
  keeps the last known number for the month and shows nothing until the first reply.
- At zero, Orbi says: "That's all 30 messages for this month. I'm back on the 1st! You can still add entries with +."
- The Home line doesn't count. It's one a day per install, down from three, enforced by the server too. After that
  day's numbers change, the card says "Tap to talk", as it does now.
- The 20-a-minute limit stays.

### 4. Asking first

Orbi starts off for everyone, including the current user. Until it's on, the app sends nothing to the server.

```
Home card:   (Orbi)  Meet Orbi, your money helper      >

Chat, the first time:
   (Orbi)   Hi! I'm Orbi.
            To help you, I send these to an outside AI service:
            - your name, balances, budget and spending totals
            - any entries I look up
            - what you type, say or photograph for me
            I also do this once a day to write my line on Home.
            Kepler's server doesn't keep any of it.
            Orbi is for people 18 and over.

            [ I'm 18+, turn on Orbi ]     Not now
```

- "Not now" goes back. The card stays, so they can change their mind.
- Settings → Preferences gets an Orbi on/off switch *(Claude's call: agreeing should be undoable)*. Turning it on there
  opens the same question.
- This replaces the chat's current intro message.

### Cheaper model

Run about 20 real Taglish messages through `gemini-3.5-flash-lite` and `gemini-3.8-flash`. Switch to Flash-Lite if it
gets the amounts, Categories and Accounts right as often. Otherwise keep Flash and tell the user: the ₱300 limit holds
either way, but covers about 13 regular users instead of 55 (rough estimates).

### Words to fix for the public

- The permission message says "Expo Go"; the can't-connect message mentions Wi-Fi and "is it running".
- About's "Your data" leaves out the name and balances.
- `site/privacy.html`: Orbi asks first, the off switch, one Home line a day, the app check.
- `docs/vision.md`: correct the Play Integrity note and close the answered launch questions.

## Constraints

- The Gemini key stays on the server (CLAUDE.md hard rule). The app check adds no secret.
- The check needs a native package, so one new development build. Order: install the new build, then deploy the server.
- Work starts from `landing-page`, which has the privacy policy.

## Steps the user does

1. In Google AI Studio, set the Gemini project's monthly spend cap to 5 USD. Worth doing today.
2. Install the new development build.
3. Say yes before the server is deployed.

## Left to the builder

- Try the app check on the phone first. Google's docs say it works outside Play, but nobody has tried it with Kepler.
- File layout, header names, and where the turned-on setting is checked so no request can slip past it.
- Tests: the check's pass and fail cases with Google faked, the budget stop, the allowance and give-back, Philippine
  months, and no request before agreeing.
