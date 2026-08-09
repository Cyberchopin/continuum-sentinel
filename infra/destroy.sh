#!/usr/bin/env bash
set -euo pipefail

: "${GOOGLE_CLOUD_PROJECT:?Set GOOGLE_CLOUD_PROJECT}"
: "${CONFIRM_PROJECT:?Set CONFIRM_PROJECT to the same project ID to authorize cleanup}"

if [[ "$CONFIRM_PROJECT" != "$GOOGLE_CLOUD_PROJECT" ]]; then
  echo "Refusing cleanup: CONFIRM_PROJECT does not match GOOGLE_CLOUD_PROJECT." >&2
  exit 1
fi

REGION="${GOOGLE_CLOUD_REGION:-us-central1}"
SERVICE="${SENTINEL_SERVICE:-continuum-sentinel}"
DATABASE="${FIRESTORE_DATABASE_ID:-continuum-sentinel}"
TOPIC="${PUBSUB_TOPIC:-sentinel-agent-events}"
SUBSCRIPTION="${PUBSUB_SUBSCRIPTION:-sentinel-agent-events-to-run}"
RUNTIME_ACCOUNT="${SENTINEL_RUNTIME_ACCOUNT:-sentinel-runtime}"
INVOKER_ACCOUNT="${SENTINEL_INVOKER_ACCOUNT:-sentinel-pubsub-invoker}"

gcloud config set project "$GOOGLE_CLOUD_PROJECT"
gcloud pubsub subscriptions delete "$SUBSCRIPTION" --quiet 2>/dev/null || true
gcloud pubsub topics delete "$TOPIC" --quiet 2>/dev/null || true
gcloud run services delete "$SERVICE" --region "$REGION" --quiet 2>/dev/null || true
gcloud firestore databases delete --database="$DATABASE" --quiet 2>/dev/null || true
gcloud artifacts docker images delete \
  "$REGION-docker.pkg.dev/$GOOGLE_CLOUD_PROJECT/cloud-run-source-deploy/$SERVICE" \
  --delete-tags --quiet 2>/dev/null || true
gcloud iam service-accounts delete \
  "$RUNTIME_ACCOUNT@$GOOGLE_CLOUD_PROJECT.iam.gserviceaccount.com" --quiet 2>/dev/null || true
gcloud iam service-accounts delete \
  "$INVOKER_ACCOUNT@$GOOGLE_CLOUD_PROJECT.iam.gserviceaccount.com" --quiet 2>/dev/null || true

if [[ "${DELETE_GEMINI_SECRET:-false}" == "true" ]]; then
  : "${GEMINI_SECRET_NAME:?Set GEMINI_SECRET_NAME when DELETE_GEMINI_SECRET=true}"
  gcloud secrets delete "$GEMINI_SECRET_NAME" --quiet 2>/dev/null || true
fi

echo "Continuum Sentinel runtime resources deleted from $GOOGLE_CLOUD_PROJECT."
echo "Review Billing and Artifact Registry before closing the project."
