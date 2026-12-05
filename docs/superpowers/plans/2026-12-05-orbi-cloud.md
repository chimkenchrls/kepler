# Orbi in the cloud — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Orbi's server runs on Cloud Run in project `kepler-app`, set up with Terraform, with the key in Secret Manager, counts in Firestore, a ₱300 budget alert, and `npm run deploy`.

**Architecture:** Terraform in `infra/` owns every resource inside the project; the project, billing link, state bucket and the key's value are one-time steps outside it. The server gains a Firestore `CountStore` and a Dockerfile; Cloud Build builds the image, `terraform apply` rolls it out.

**Tech Stack:** Terraform (google provider), Cloud Run v2, Artifact Registry, Cloud Build, Secret Manager, Firestore (native), Billing Budgets; `@google-cloud/firestore` on Node 24.

**Spec:** `docs/superpowers/specs/2026-12-05-orbi-cloud-design.md` (and build step 4 of `2026-12-05-orbi-design.md`).

## Global Constraints

- Project `kepler-app`, region `asia-southeast1`, Cloud Run service `orbi`, secret `gemini-api-key`, Artifact Registry repo `kepler`, service account `orbi-server`.
- The Gemini key is never in Terraform files, Terraform state, git, logs, CI or chat. Terraform creates the secret without a version.
- Cloud Run: min 0, max 2 instances, unauthenticated invoke allowed, `GEMINI_API_KEY` from the secret, `GEMINI_MODEL=gemini-3.8-flash`.
- Budget: ₱300 a month (or the equivalent in the billing account's currency, with a comment), alerts at 50%, 90%, 100%.
- Limits unchanged: 500 per install per month, 20 per minute, 3,000 a day across installs.
- Never commit `*.tfstate`, `.terraform/`, `*.tfvars` with account IDs, or `.env` files.
- One commit per task on `main`, no co-author line; root and server checks pass before each commit.

## Review Focus

1. **Two Cloud Run instances counting at once:** the Firestore increment must be atomic, so the 21st call in a minute is refused even when split across instances. → test in Task 1 (fake store with concurrent increments) and the transaction/`increment` choice.
2. **Firestore unreachable or slow:** a counting error must refuse the request with a 5xx `{text}`, never let it through uncounted. → test in Task 1.
3. **Deploying with uncommitted changes:** `npm run deploy` refuses. → Task 2.
4. **The key leaking through the key script** (echoed, in shell history, in `ps`): it is read from `server/.env` and piped via stdin. → Task 2.
5. **Old counters piling up:** each counter document carries an expiry timestamp with a TTL policy. → Tasks 1–2.

---

### Task 1: Firestore counts and the container

**Files:**
- Create: `server/src/firestoreStore.ts`, `server/src/firestoreStore.test.ts`, `server/Dockerfile`, `server/.dockerignore`
- Modify: `server/src/main.ts`, `server/src/app.ts` (only if a counting error isn't already a 5xx), `server/package.json` (`@google-cloud/firestore`)

**Interfaces:**
- Consumes: `CountStore = { increment(key: string): Promise<number> }`, `createLimits`, `memoryStore` (`server/src/limits.ts`).
- Produces: `firestoreStore(db: FirestoreLike, now: () => Date): CountStore` where `FirestoreLike` is the minimal slice of the Firestore client the store uses (so tests pass a fake). Collection `counts`; document id = the key (encode `:` safely if needed); fields `n` (number) and `expires` (Timestamp: minute keys +2 minutes, day keys +2 days, month keys +40 days). `increment` runs in a transaction (read `n`, write `n+1`, return it), so concurrent calls never return the same number.
- `main.ts`: when `process.env.K_SERVICE` is set (Cloud Run), use `firestoreStore(new Firestore(), () => new Date())`; otherwise `memoryStore()`.
- A store error during `limits.check` → the route answers 503 `{text: "I can't count right now. Try again in a bit."}` and does not call Gemini.
- `Dockerfile`: `node:24-slim`, `WORKDIR /app`, copy `package.json` + `package-lock.json`, `npm ci --omit=dev`, copy `src/`, `ENV NODE_ENV=production`, `CMD ["node", "src/main.ts"]`. `.dockerignore`: `node_modules`, `.env`, `*.test.ts`.

- [ ] **Step 1: Write the failing tests** (`node:test`, fake `FirestoreLike` with an in-memory map and serialised transactions): first `increment('n:a:1')` → 1, second → 2; 25 concurrent increments → the returned numbers are exactly 1…25; the written doc has `expires` 2 minutes after `now` for an `n:` key, 2 days for `d:`, 40 days for `m:`; a fake whose transaction throws → `/chat` returns 503 with the text above and the model is not called (in `app.test.ts`).
- [ ] **Step 2: Run** `npm --prefix server test` — FAIL.
- [ ] **Step 3: Implement**; `npm --prefix server install @google-cloud/firestore`.
- [ ] **Step 4: Run** server tests + typecheck — PASS; `docker build -t orbi-test server` succeeds and `docker run --rm -e GEMINI_API_KEY=x -e PORT=8080 -p 8080:8080 orbi-test` answers `curl localhost:8080/health` with `ok` (then stop it). Root checks pass.
- [ ] **Step 5: Commit** `Orbi server: Firestore counts and container`.

### Task 2: Terraform and the deploy scripts

**Files:**
- Create: `infra/versions.tf`, `infra/main.tf`, `infra/variables.tf`, `infra/outputs.tf`, `infra/backend.tf`, `infra/README.md`, `infra/.gitignore`, `scripts/deploy.sh`, `scripts/put-gemini-key.sh`
- Modify: root `package.json` (`"deploy": "bash scripts/deploy.sh"`), `.github/workflows/ci.yml` (Terraform fmt and validate)

**Interfaces:**
- Variables: `project_id` (default `kepler-app`), `region` (default `asia-southeast1`), `billing_account` (no default; passed via `TF_VAR_billing_account` or a git-ignored `terraform.tfvars`), `image` (no default), `budget_amount` (default `300`), `budget_currency` (default `PHP`).
- `backend.tf`: `gcs` backend, bucket `kepler-app-tfstate`, prefix `orbi`.
- Resources, per the spec's "What Terraform manages": `google_project_service` for run, artifactregistry, cloudbuild, secretmanager, firestore, billingbudgets (`disable_on_destroy = false`); `google_artifact_registry_repository` `kepler` (Docker); `google_service_account` `orbi-server`; `google_secret_manager_secret` `gemini-api-key` (no version) + `secretAccessor` for the service account on that secret only; `google_firestore_database` `(default)` native in the region + `google_project_iam_member` `roles/datastore.user` for the service account; a TTL policy on `counts.expires` (`google_firestore_field` with `ttl_config`); `google_cloud_run_v2_service` `orbi` (image `var.image`, service account, env `GEMINI_MODEL`, `GEMINI_API_KEY` from the secret's `latest`, scaling 0–2, `deletion_protection = false`); `google_cloud_run_v2_service_iam_member` `allUsers` → `roles/run.invoker`; `google_billing_budget` on `var.billing_account` filtered to the project, `var.budget_amount` `var.budget_currency`, thresholds 0.5/0.9/1.0.
- Outputs: `orbi_url` (the service URI), `image_repo` (`asia-southeast1-docker.pkg.dev/kepler-app/kepler`).
- `infra/.gitignore`: `.terraform/`, `*.tfstate*`, `terraform.tfvars`. Commit `.terraform.lock.hcl`.
- `scripts/deploy.sh`: `set -euo pipefail`; refuse unless `git status --porcelain` is empty ("Commit or stash your changes first."); `TAG=$(git rev-parse --short HEAD)`; `gcloud builds submit server --project kepler-app --region asia-southeast1 --tag <image_repo>/orbi:$TAG`; `terraform -chdir=infra apply -var image=<image_repo>/orbi:$TAG`; print the URL.
- `scripts/put-gemini-key.sh`: reads the `GEMINI_API_KEY=` line from `server/.env` without echoing; refuses if empty; pipes it with `printf %s` to `gcloud secrets versions add gemini-api-key --project kepler-app --data-file=-`; prints only "Key added (version N)."
- CI: a job step that installs Terraform (official `hashicorp/setup-terraform` action) and runs `terraform -chdir=infra fmt -check` and `terraform -chdir=infra init -backend=false && terraform -chdir=infra validate`.
- `infra/README.md`: for a beginner — what each resource is in one line, the one-time steps in order, how to deploy, how to read the logs (`gcloud run services logs read orbi --region asia-southeast1 --project kepler-app`).

- [ ] **Step 1: Write** the files above.
- [ ] **Step 2: Check** `terraform -chdir=infra fmt -check`, `terraform -chdir=infra init -backend=false`, `terraform -chdir=infra validate` — all pass; `bash -n` on both scripts; `scripts/deploy.sh` with a dirty tree prints the refusal and exits non-zero. Root and server checks pass.
- [ ] **Step 3: Commit** `Orbi infra: Terraform and deploy scripts`.

### Task 3: One-time setup and first deploy (controller, with the user — not a subagent)

These touch the user's Google account and billing, so each command is explained and confirmed with the user before it runs.

- [ ] **Step 1:** Terraform installed (`terraform version`). The user runs `! gcloud auth application-default login`.
- [ ] **Step 2:** `gcloud projects create kepler-app --name="Kepler"` (if the id is taken, pick `kepler-app-<suffix>` and set `project_id` everywhere); `gcloud billing accounts list`; `gcloud billing projects link kepler-app --billing-account <id>`; `gcloud services enable storage.googleapis.com cloudbilling.googleapis.com --project kepler-app`.
- [ ] **Step 3:** `gcloud storage buckets create gs://kepler-app-tfstate --project kepler-app --location asia-southeast1 --uniform-bucket-level-access` and `gcloud storage buckets update gs://kepler-app-tfstate --versioning`.
- [ ] **Step 4:** `TF_VAR_billing_account=<id> terraform -chdir=infra init`, then a first `apply` targeting everything except the Cloud Run service (there's no image yet): `-target` the APIs, repo, service account, secret, IAM, Firestore, TTL and budget.
- [ ] **Step 5:** `bash scripts/put-gemini-key.sh`.
- [ ] **Step 6:** `npm run deploy` (with `TF_VAR_billing_account` set). Then `curl <orbi_url>/health` → `ok`, and one `/home-line` call with a made-up summary returns a line.
- [ ] **Step 7:** Set `.env.local` to `EXPO_PUBLIC_ORBI_URL=<orbi_url>`; the user restarts Expo and Orbi works on mobile data with the computer's server stopped.

### Task 4: Docs

- [ ] **Step 1:** `server/README.md` gets a "Running in the cloud" pointer to `infra/README.md`; `CLAUDE.md` notes Orbi's server is on Cloud Run (project `kepler-app`) and part 2 is done; `docs/vision.md` notes Terraform and Cloud Run under Decided if not already covered.
- [ ] **Step 2:** Commit `Docs: Orbi in the cloud`; push; CI green.
