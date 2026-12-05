#!/usr/bin/env bash
# Store the GEMINI_API_KEY from server/.env as a new Secret Manager version. Never prints the key.
set -euo pipefail
cd "$(dirname "$0")/.."

KEY=$(grep '^GEMINI_API_KEY=' server/.env | head -n1 | cut -d= -f2- | tr -d '\r' || true)
# Strip one pair of surrounding quotes, if present.
case "$KEY" in
  \"*\") KEY=${KEY#\"}; KEY=${KEY%\"} ;;
  \'*\') KEY=${KEY#\'}; KEY=${KEY%\'} ;;
esac
if [ -z "$KEY" ]; then
  echo "No GEMINI_API_KEY found in server/.env." >&2
  exit 1
fi

NAME=$(printf %s "$KEY" | gcloud secrets versions add gemini-api-key --project kepler-app-5658 --data-file=- --format='value(name)')
echo "Key added (version ${NAME##*/})."
