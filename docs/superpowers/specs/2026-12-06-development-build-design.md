# Development build

## Why

Kepler is going public on the Play Store (decided 2026-12-06: free, Orbi with a monthly allowance, paid tier later).
The first of four projects is a development build: Kepler as its own installed Android app instead of running inside
Expo Go. It unlocks:

- the 9 PM reminder and the "Tap to log" notification, which Expo Go 58 can't show (expo/expo#53907);
- Play Integrity, the "is this the real app?" check Orbi's server will need for public users (project 2);
- the path to the Play Store (project 3), which needs the same app ID and signing key.

## Goals

- An installable Kepler development build on the user's Android phone, made with EAS Build in the cloud.
- The user's real data moved over from Expo Go.
- Both notifications tested on the phone.

## Non-goals

- A standalone build that works without the laptop (a `preview` profile). Add it when testers need one.
- iOS. Kepler is Android-only for now.
- Play Store upload, store listing, production server: project 3.

## Approaches

- **EAS Build in the cloud (picked).** No Android Studio needed; AGENTS.md says to use it. EAS also creates and keeps
  the app's signing key, which the Play Store version must keep using.
- Local build with `npx expo run:android`: needs Android Studio and the Android SDK on the laptop. Rejected: heavy
  setup for a beginner, and the signing key would live only on this laptop.
- Stay on Expo Go: can't show notifications or run Play Integrity. Rejected.

## Decisions

- Android package name (the app's permanent ID): `com.chimkenchrls.kepler`.
- App name shown under the icon: `Kepler` (now `kepler`).
- `eas.json` gets one `development` profile: development client, internal distribution, APK. Its `env` holds
  `EXPO_PUBLIC_ORBI_URL`, the Orbi server's public address, because cloud builds can't read the git-ignored
  `.env.local`. It holds no key: the Gemini key stays on the server (CLAUDE.md hard rule).
- `expo-dev-client` is installed with `npx expo install`.
- The signing key is made and kept by EAS (answer yes when the first build asks).

## Steps the user does

Interactive, so they run them with `!` in Claude Code or in their own terminal:

1. Make a free Expo account at expo.dev.
2. `npx eas-cli@latest login`, then `npx eas-cli@latest init` (links the project; writes its id into `app.json`).
3. After the build: open its link on the phone, install the APK (allow installs from the browser).
4. In Expo Go: Settings → Backup & export → Share a Backup to Drive. In the new app: Restore from backup.
5. Turn on both notifications in Settings → Reminders and check they show.

## Left to the builder

- Exact `eas.json` fields for the installed eas-cli (28.x) and SDK 58: check the versioned docs.
- Whether `npx expo start` needs `--dev-client` with SDK 58 to open in the build instead of Expo Go.
- Updating `docs/vision.md` (the public-launch decision) and CLAUDE.md's current phase and "Next" line.

## 2026-12-07: the `public` profile

`eas.json` now has a `public` profile: a standalone, release-mode Android APK for downloading from a website, signed with the same key EAS already holds (the one Orbi's server accepts). Build it with `npx eas-cli@latest build --profile public --platform android`. It raises the Android version code each build. `development` and `public` both extend a shared `base`.

Never publish the development APK: it can run any code under Kepler's signing key.
