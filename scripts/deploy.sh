#!/usr/bin/env bash
# Build the server image with Cloud Build, then roll it out with Terraform.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -n "$(git status --porcelain)" ]; then
  echo "Commit or stash your changes first." >&2
  exit 1
fi

REPO=asia-southeast1-docker.pkg.dev/kepler-app-5658/kepler
TAG=$(git rev-parse --short HEAD)
IMAGE="$REPO/orbi:$TAG"

gcloud builds submit server --project kepler-app-5658 --region asia-southeast1 --tag "$IMAGE"
terraform -chdir=infra apply -var "image=$IMAGE"
echo "Orbi is at: $(terraform -chdir=infra output -raw orbi_url)"
