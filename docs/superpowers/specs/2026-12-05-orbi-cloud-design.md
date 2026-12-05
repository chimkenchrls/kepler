# Orbi in the cloud (Phase 2, build step 4)

Decided with the user on 2026-12-05. Build step 4 of `2026-12-05-orbi-design.md`: Orbi's server moves from the user's computer to Google Cloud.

## Why

Today Orbi only works while the user's computer runs `npm --prefix server run dev` and the phone is on the same Wi-Fi. In the cloud it works anywhere. It is also the first real piece of the portfolio's cloud work, so it is set up the way a team would: as code, reviewable and rebuildable.

## Goals

- The server runs on **Cloud Run** in a new project, **`kepler-app`**, region **`asia-southeast1`** (Singapore, closest to the Philippines).
- Everything in that project is described by **Terraform** in `infra/`. One command creates or updates it, and the setup is versioned with the code.
- The Gemini key lives in **Secret Manager** and reaches the server as `GEMINI_API_KEY`. It is never in Terraform files, Terraform state, git, logs or chat.
- Message counts live in **Firestore**, so limits survive restarts and new instances.
- A **budget alert** of ₱300 a month emails the user at 50%, 90% and 100%.
- **`npm run deploy`** builds the server in the cloud and rolls it out.
- The app points at the Cloud Run address (`EXPO_PUBLIC_ORBI_URL` in `.env.local`).

## Non-goals

- Separate dev and prod environments: the user's computer stays the place to try changes; a cloud dev environment comes later.
- Deploys from GitHub Actions, uptime checks and dashboards (Phase 5).
- Login, or any change to what the server does.
- Moving the Gemini key's billing: Gemini stays billed on the AI Studio project (`gen-lang-client-0371303744`). The budget alert covers only `kepler-app`.

## Anti-goals

- The key in Terraform state. (Terraform creates the secret empty; the key is added outside it.)
- A surprise bill: limits stay as they are (500 per install per month, 20 per minute, 3,000 a day across installs), Cloud Run is capped at a small number of instances, and the budget alert watches the rest.
- Anything Terraform can't recreate, other than the one-time steps below.

## Approaches

1. **Terraform from the start (chosen).** All resources as code in `infra/`. Slower the first time; it is the portfolio skill, it is on Phase 5's list anyway, and a later dev/prod split is a copy.
2. `gcloud` commands now, Terraform later. Running in minutes, but redone later and not saved as code meanwhile. Not chosen.

## One-time steps (outside Terraform, done once with the user)

1. Install Terraform on the user's computer, and sign Terraform in to Google with `gcloud auth application-default login` (the user runs it; it opens a browser).
2. Create the `kepler-app` project and link it to the user's billing account (the same one the Gemini key uses). Projects and billing links stay outside Terraform: creating projects from Terraform needs organisation-level permissions a personal account doesn't have.
3. Create a Cloud Storage bucket for Terraform's state (its record of what exists), with versioning on. The state stays out of git.
4. After Terraform has created the empty secret: add the key to it with a script that reads it from `server/.env` and pipes it to `gcloud secrets versions add`, never printing it.

## What Terraform manages

- The Google APIs the project needs (Cloud Run, Artifact Registry, Cloud Build, Secret Manager, Firestore, Billing Budgets).
- An Artifact Registry repository for the server's container images.
- A service account for the server, with only: read access to the one secret, and Firestore read/write.
- The secret `gemini-api-key`, without a version.
- The Firestore database (native mode, `asia-southeast1`).
- The Cloud Run service `orbi`: the image passed in at deploy time, `GEMINI_API_KEY` from the secret, `GEMINI_MODEL`, at most 2 instances, at least 0, open to unauthenticated requests (the app has no login; the install ID and limits protect it).
- The billing budget: ₱300 a month, alerts at 50%, 90%, 100% to the account's billing contacts. If the billing account's currency isn't PHP, the amount is the equivalent in that currency, stated in a comment.

## Server changes

- A `CountStore` backed by Firestore: an atomic increment that returns the new count, one document per key, with an expiry so old counters clean themselves up. Used on Cloud Run; the memory store stays for local runs and tests.
- A `Dockerfile` for the server. The server's runtime doesn't need the app's protocol file (its imports are type-only and stripped by Node), so the image holds only `server/`.
- Cloud Run gives the port in `PORT`, which `main.ts` already reads.

## Deploying

`npm run deploy` (from the repo root): builds the image with Cloud Build, tagged with the git commit, pushes it to Artifact Registry, then runs `terraform apply` with that image. Refuses to run with uncommitted changes, so every deployed image matches a commit.

## Left to the builder

- Terraform file layout, provider versions, and variable names (project, region, billing account, image).
- The Firestore expiry mechanism (a TTL policy on a timestamp field is the suggestion).
- How `main.ts` picks the store (`K_SERVICE`, set by Cloud Run, is the suggestion).
- A short `infra/README.md` for a beginner: what each one-time step does and how to deploy.
- Tests: the Firestore store against a fake or the emulator if practical, otherwise behind the `CountStore` interface the limits tests already cover; `terraform validate` and `terraform fmt -check` in CI.
