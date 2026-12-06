# Development Build Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kepler installed on the user's Android phone as its own development build, made with EAS Build, with their data moved over and both notifications tested.

**Architecture:** Config only, no app code: an Android package name in `app.json`, `expo-dev-client`, and an `eas.json` with one `development` profile. Task 2 is run by the main session with the user, because login, project linking and installing on the phone are interactive.

**Tech Stack:** Expo SDK 58, EAS CLI 28.x (`npx eas-cli@latest`), expo-dev-client.

**Spec:** `docs/superpowers/specs/2026-12-06-development-build-design.md`

## Global Constraints

- Android package: `com.chimkenchrls.kepler`. App name: `Kepler`. Keep `slug` as `kepler`.
- `eas.json` holds no key or credential. Its only env value is `EXPO_PUBLIC_ORBI_URL` (the Orbi server's public address, copied from `.env.local`). The Gemini key never enters the app (CLAUDE.md hard rule).
- Install packages with `npx expo install`, never `npm install`.
- Before writing Expo/EAS config, read the SDK 58 docs (`https://docs.expo.dev/versions/v58.0.0/`, and the EAS pages linked from `https://docs.expo.dev/llms.txt`), per AGENTS.md.
- Explain each step to the user in plain words (CLAUDE.md: the user is a beginner).

## Review Focus

- `.env.local` and any credential file must stay out of git; `eas.json` must hold only the public Orbi URL.
- The user's usual `npx expo start` must still be able to open Expo Go after `expo-dev-client` is added (until the build is installed): note the key to switch in the handoff.
- Renaming `name` to `Kepler` must not change `slug` (the EAS project link) or `scheme` (`kepler://` links the notifications use).
- `npx expo-doctor` must pass with the new package.
- The user's data: they must make a Backup in Expo Go before relying on the new app; nothing deletes Expo Go's copy.

---

### Task 1: Build config and docs

**Files:**
- Modify: `app.json` (`expo.name`, `expo.android.package`)
- Modify: `package.json`, `package-lock.json` (via `npx expo install expo-dev-client`)
- Create: `eas.json`
- Modify: `docs/vision.md` (a decision line: public launch, 2026-12-06), `CLAUDE.md` (project description and "Next")
- Add to the commit: `docs/superpowers/specs/2026-12-06-development-build-design.md`, this plan

**Interfaces:**
- Produces: an EAS build profile named `development` (development client, internal distribution, Android APK, `env.EXPO_PUBLIC_ORBI_URL`), used by Task 2's `npx eas-cli@latest build --profile development --platform android`.

- [ ] **Step 1:** Read the SDK 58 docs for `expo-dev-client` and EAS Build's `eas.json` (development builds, `developmentClient`, `distribution`, `android.buildType`, `env`).
- [ ] **Step 2:** Set `expo.name` to `Kepler` and `expo.android.package` to `com.chimkenchrls.kepler` in `app.json`.
- [ ] **Step 3:** Run `npx expo install expo-dev-client`.
- [ ] **Step 4:** Create `eas.json` with the `development` profile above (and the `cli` block the docs call for). Copy the URL value from `.env.local`.
- [ ] **Step 5:** In `docs/vision.md`, add under the decided items: **Public launch** (2026-12-06): free on the Play Store for real users; Orbi gets a monthly message allowance, with the Home line on its own cheap daily limit; a paid tier waits until users ask for more. Order: development build, Orbi for the public (Play Integrity, allowance in the app, Gemini paid tier), store-ready (privacy policy, listing, production server, 14-day closed test with 12 testers), paid tier later. A landing page may offer the APK before Play: a directly downloaded APK fails Play Integrity, so Orbi needs another check for those installs, to be settled in project 2. In `CLAUDE.md`, change the first paragraph from "one user" to the public launch, and "Next:" to the development build, then Orbi for the public, then store-ready; bill reminders after.
- [ ] **Step 6:** Verify: `npx expo-doctor` passes; `npx expo config --type public | grep -E "package|name|slug|scheme"` shows `com.chimkenchrls.kepler`, `Kepler`, `kepler`, `kepler`; `npx tsc --noEmit` and `npx expo lint` pass; `git status` shows no `.env*` file.
- [ ] **Step 7:** Commit: `Development build: package name, dev client, eas.json` with the co-author line.

### Task 2: Build and install (main session, with the user)

- [ ] **Step 1:** User runs `! npx eas-cli@latest login` (after making a free account at expo.dev).
- [ ] **Step 2:** User runs `! npx eas-cli@latest init`; commit the `extra.eas.projectId` (and `owner`, if added) it writes to `app.json`.
- [ ] **Step 3:** User runs `! npx eas-cli@latest build --profile development --platform android`, answering yes to creating a new Android keystore. Expected: a build page link; finished in about 10–20 minutes.
- [ ] **Step 4:** User opens the build's install link on the phone and installs the APK.
- [ ] **Step 5:** User makes a Backup in Expo Go (Settings → Backup & export → Share to Drive), starts `npx expo start`, opens Kepler from the dev build, and restores the Backup.
- [ ] **Step 6:** User turns on the 9 PM reminder and Tap to log in Settings → Reminders. Expected: the pinned notification shows; tapping it opens Add. Record the result in `docs/vision.md` (the Quick log line says to test both then).
- [ ] **Step 7:** Push.
