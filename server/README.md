# Orbi server

A small server that sits between the Kepler app and Gemini. The Gemini key lives only here, never in the app.

## Run it on your computer

1. Install its packages: `npm --prefix server ci` (from the repo root).
2. Copy `server/.env.example` to `server/.env`.
3. Open `server/.env` and paste your Gemini key after `GEMINI_API_KEY=`. Never paste the key in chat or commit it; `.env` is git-ignored.
4. Start it: `npm --prefix server run dev`. It listens on port 8787.
5. Find your computer's Wi-Fi (LAN) address, the number your router gave it, like `192.168.1.23`, which your phone uses to reach it on the same Wi-Fi. On Linux run `hostname -I`.
6. In the app's `.env.local` (repo root) add `EXPO_PUBLIC_ORBI_URL=http://<that address>:8787`, then restart `npx expo start`.

Check it works by opening `http://<that address>:8787/health` on your phone. It should say `ok`.

## Running in the cloud

The real server runs on Google Cloud Run. How it's set up and how to deploy a new version: `infra/README.md`.

A local server skips the app check (there is no Google to ask), so the phone can talk to it freely. On Cloud Run it is always on.

## Checks

`npm --prefix server run typecheck` and `npm --prefix server test`.

## Comparing models on Taglish

`npm --prefix server run eval -- gemini-3.8-flash gemini-3.5-flash-lite` sends 23 Taglish messages to each model named, using the key in `server/.env`, and prints pass or fail per message, the score, the cost and the median seconds. It makes real, paid calls (about 0.14 USD for both models), and isn't part of `npm test`. The messages and expected answers are in `server/eval/taglish.ts`.
