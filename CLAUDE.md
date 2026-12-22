@AGENTS.md

# Kepler

A mobile budget tracker for people in the Philippines who spend with cash, GCash, Maya and bank accounts, launching publicly on the Play Store. It tracks the monthly budget and answers "how much can I spend today?". It is also a portfolio project, for both the app and the cloud/DevOps work behind it.

Full feature list and undecided questions: `docs/vision.md`. Read it before planning or building any feature. When a decision gets made, move it out of "Open questions" in that file.

## Working with the user

The user is a beginner. Explain each step in plain language as you go: what you are doing and why. Define jargon the first time it comes up.

## Hard rule: the Gemini API key

The Gemini API key lives only on the backend, loaded from Secret Manager (or a local `.env` during development). The app calls the backend, and the backend calls Gemini. Keep the key out of app code, `app.json`, `EXPO_PUBLIC_*` variables, test fixtures, CI logs and git history. Anything bundled into the app can be extracted from it, so a key shipped in the app counts as leaked. Before committing, check that no key or credential file is staged.

## Tech choices

- App: React Native + Expo + TypeScript (tested on the phone in Kepler's own development build, made with EAS)
- Navigation: Expo Router, per `AGENTS.md`
- AI: Gemini API, called only from the backend
- Later: backend on Google Cloud (Cloud Run, Cloud Scheduler, Secret Manager), Terraform, GitHub Actions CI/CD, monitoring, separate dev and prod environments
- First version has no login
- Currency is PHP (₱)

## Build phases

Current phase: **4, Polish.** Phases 1, 2 and 3 are done, plus the monochrome redesign pulled forward from Phase 4 (spec in `docs/superpowers/specs/2026-11-29-monochrome-redesign-design.md`). Phase 2 is Orbi: chat, logging, the Home line (spec in `docs/superpowers/specs/2026-12-05-orbi-design.md`), and voice and scanning (spec in `docs/superpowers/specs/2026-12-06-orbi-voice-scanning-design.md`). Orbi's server runs on Cloud Run in project `kepler-app-5658`, set up with Terraform in `infra/` (spec in `docs/superpowers/specs/2026-12-05-orbi-cloud-design.md`; deploy with `npm run deploy`, which reads the billing account from the git-ignored `infra/terraform.tfvars`). Phase 4 so far: Where it went, monthly spending by Category (spec in `docs/superpowers/specs/2026-12-06-where-it-went-design.md`), and savings goals (spec in `docs/superpowers/specs/2026-12-06-savings-goals-design.md`; read its last section, which replaces earlier parts), and export to CSV (spec in `docs/superpowers/specs/2026-12-06-export-csv-design.md`), and the daily streak (spec in `docs/superpowers/specs/2026-12-11-daily-streak-design.md`; released in 1.0.2). The development build is done (spec in `docs/superpowers/specs/2026-12-06-development-build-design.md`). Orbi for the public is built (app check, monthly budget and message allowance, asking before sending, the cheaper `gemini-3.5-flash-lite` model; spec in `docs/superpowers/specs/2026-12-07-orbi-public-design.md`), deployed and working on the phone. Kepler 1.0.0 is out (2026-12-07), 1.0.1 (2026-12-09) with everyday fixes, and 1.0.2 (2026-12-13) with the daily streak: the APK is in GitHub Releases and the landing page, deployed from `site/`, is https://keplerph.vercel.app. The smart 9 PM reminder (spec in `docs/superpowers/specs/2026-12-12-smart-reminder-design.md`) is merged into `main`, waiting for its review and phone test. Kepler 1.0.3 (plan in `docs/superpowers/plans/2026-12-22-kepler-1.0.3.md`): parts 1 to 3 are built on branch `kepler-1.0.3`; the Taglish check and part 4 (test and release) are still to do. Next: Google Play (see Public launch in `docs/vision.md`). Bill reminders come after.

1. Foundation: manual entry, categories, accounts, monthly budget, transaction list
2. AI: Orbi, a money coach that also logs (Taglish text, voice, receipts and screenshots)
3. Kepler features: daily number, wallet count, payday mode
4. Polish: charts, reminders, goals, export
5. Cloud/DevOps: backend, sync, Terraform, CI/CD, monitoring (parts may start earlier)

## Agent skills

### Issue tracker

Issues live in GitHub Issues for chimkenchrls/kepler, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created only when needed. See `docs/agents/domain.md`.
