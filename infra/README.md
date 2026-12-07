# Orbi infrastructure

Terraform is a tool where you describe cloud things in files, and it creates them for you. These files describe everything Orbi's server needs on Google Cloud (project `kepler-app-5658`, region `asia-southeast1`, which is Singapore).

## What each resource is

- **APIs (`google_project_service`)**: Google Cloud features are off until you switch them on. This turns on the ones we use.
- **Artifact Registry `kepler`**: a storage shelf for the server's container images. A container image is the server packaged so Google can run it.
- **Service account `orbi-server`**: a robot identity the server runs as. It can only read one secret and use the database.
- **Secret `gemini-api-key`**: a locked box for the Gemini key. Terraform makes the empty box. The key goes in with `scripts/put-gemini-key.sh`, so it never touches Terraform or git.
- **Firestore database**: the database that stores usage counters (how many requests each install made).
- **TTL policy on `counts.expires`**: Firestore deletes old counters by itself once their `expires` time passes.
- **Cloud Run service `orbi`**: runs the container. It sleeps at zero instances when nobody uses it (no cost) and scales to at most 2. Anyone can call it, because the app has no login; the server's limits protect it.
- **Play Integrity API and `ORBI_APP_CERTS`**: on every request the app sends a token from Google Play Integrity. The server asks Google to decode it and only answers if it comes from the real Kepler package, signed with a certificate listed in `ORBI_APP_CERTS`, on a genuine phone. Google Play's own signing certificate gets added to that list when the app goes on the Play Store. If Google can't be reached the server answers 503, never a pass.
- **Billing budget**: emails you at 50%, 90% and 100% of 300 a month. If your billing account is not in PHP, set `budget_amount` and `budget_currency` to the equivalent.

## One-time steps, in order

1. Install `gcloud` and Terraform. Run `gcloud auth login` and `gcloud auth application-default login`.
2. Create the project `kepler-app-5658` and link a billing account to it.
3. Create the bucket that holds Terraform's memory (the state): `gcloud storage buckets create gs://kepler-app-5658-tfstate --project kepler-app-5658 --location asia-southeast1`.
4. Find your billing account ID with `gcloud billing accounts list`, then `export TF_VAR_billing_account=XXXXXX-XXXXXX-XXXXXX` (or put it in `infra/terraform.tfvars`, which git ignores).
5. `terraform -chdir=infra init`.
6. Create just the secret box first (Cloud Run needs a key version to exist before it starts): `terraform -chdir=infra apply -target=google_secret_manager_secret.gemini -var image=unused`.
7. Put the key in: `bash scripts/put-gemini-key.sh` (reads `server/.env`, prints no key).
8. Deploy the real server (below).

## Deploy

`npm run deploy` from the repo root. It refuses if you have uncommitted changes, builds the image with Cloud Build, tags it with the git commit, and runs `terraform apply`, which shows what will change and waits for you to type `yes`. It prints the server URL at the end.

The app finds the server through `EXPO_PUBLIC_ORBI_URL` in the git-ignored `.env.local` at the repo root: set it to that URL.

## Logs

```
gcloud run services logs read orbi --region asia-southeast1 --project kepler-app-5658
```
