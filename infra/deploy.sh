#!/usr/bin/env bash
set -euo pipefail

: "${GOOGLE_CLOUD_PROJECT:?Set GOOGLE_CLOUD_PROJECT to a dedicated hackathon project}"
: "${GEMINI_SECRET_NAME:?Set GEMINI_SECRET_NAME to an existing Secret Manager secret containing the Gemini API key}"

REGION="${GOOGLE_CLOUD_REGION:-us-central1}"
SERVICE="${SENTINEL_SERVICE:-continuum-sentinel}"
DATABASE="${FIRESTORE_DATABASE_ID:-continuum-sentinel}"
TOPIC="${PUBSUB_TOPIC:-sentinel-agent-events}"
SUBSCRIPTION="${PUBSUB_SUBSCRIPTION:-sentinel-agent-events-to-run}"
RUNTIME_ACCOUNT="${SENTINEL_RUNTIME_ACCOUNT:-sentinel-runtime}"
INVOKER_ACCOUNT="${SENTINEL_INVOKER_ACCOUNT:-sentinel-pubsub-invoker}"
RUNTIME_EMAIL="${RUNTIME_ACCOUNT}@${GOOGLE_CLOUD_PROJECT}.iam.gserviceaccount.com"
INVOKER_EMAIL="${INVOKER_ACCOUNT}@${GOOGLE_CLOUD_PROJECT}.iam.gserviceaccount.com"

gcloud config set project "$GOOGLE_CLOUD_PROJECT"
gcloud services enable \
  run.googleapis.com \
  firestore.googleapis.com \
  pubsub.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com

gcloud secrets describe "$GEMINI_SECRET_NAME" >/dev/null

gcloud iam service-accounts describe "$RUNTIME_EMAIL" >/dev/null 2>&1 || \
  gcloud iam service-accounts create "$RUNTIME_ACCOUNT" --display-name="Continuum Sentinel runtime"
gcloud iam service-accounts describe "$INVOKER_EMAIL" >/dev/null 2>&1 || \
  gcloud iam service-accounts create "$INVOKER_ACCOUNT" --display-name="Continuum Sentinel Pub/Sub invoker"

gcloud projects add-iam-policy-binding "$GOOGLE_CLOUD_PROJECT" \
  --member="serviceAccount:$RUNTIME_EMAIL" \
  --role="roles/datastore.user" >/dev/null
gcloud secrets add-iam-policy-binding "$GEMINI_SECRET_NAME" \
  --member="serviceAccount:$RUNTIME_EMAIL" \
  --role="roles/secretmanager.secretAccessor" >/dev/null

gcloud firestore databases describe --database="$DATABASE" >/dev/null 2>&1 || \
  gcloud firestore databases create \
    --database="$DATABASE" \
    --location="$REGION" \
    --type=firestore-native

gcloud pubsub topics describe "$TOPIC" >/dev/null 2>&1 || gcloud pubsub topics create "$TOPIC"

gcloud run deploy "$SERVICE" \
  --source . \
  --region "$REGION" \
  --service-account "$RUNTIME_EMAIL" \
  --min 0 \
  --max 2 \
  --cpu 1 \
  --memory 512Mi \
  --concurrency 20 \
  --timeout 60 \
  --no-allow-unauthenticated \
  --set-env-vars="STORE_DRIVER=firestore,FIRESTORE_DATABASE_ID=$DATABASE,GEMINI_MODEL=gemini-3.5-flash,GOOGLE_CLOUD_PROJECT=$GOOGLE_CLOUD_PROJECT,TRUST_CLOUD_RUN_IDENTITY=true" \
  --set-secrets="GEMINI_API_KEY=$GEMINI_SECRET_NAME:latest"

SERVICE_URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
gcloud run services add-iam-policy-binding "$SERVICE" \
  --region "$REGION" \
  --member="serviceAccount:$INVOKER_EMAIL" \
  --role="roles/run.invoker" >/dev/null

PROJECT_NUMBER="$(gcloud projects describe "$GOOGLE_CLOUD_PROJECT" --format='value(projectNumber)')"
gcloud beta services identity create --service=pubsub.googleapis.com --project="$GOOGLE_CLOUD_PROJECT" >/dev/null
gcloud projects add-iam-policy-binding "$GOOGLE_CLOUD_PROJECT" \
  --member="serviceAccount:service-${PROJECT_NUMBER}@gcp-sa-pubsub.iam.gserviceaccount.com" \
  --role="roles/iam.serviceAccountTokenCreator" >/dev/null

if gcloud pubsub subscriptions describe "$SUBSCRIPTION" >/dev/null 2>&1; then
  gcloud pubsub subscriptions update "$SUBSCRIPTION" \
    --push-endpoint="$SERVICE_URL/api/events" \
    --push-auth-service-account="$INVOKER_EMAIL"
else
  gcloud pubsub subscriptions create "$SUBSCRIPTION" \
    --topic="$TOPIC" \
    --ack-deadline=60 \
    --push-endpoint="$SERVICE_URL/api/events" \
    --push-auth-service-account="$INVOKER_EMAIL"
fi

printf 'Continuum Sentinel deployed privately.\nService: %s\nTopic: %s\nSubscription: %s\n' "$SERVICE_URL" "$TOPIC" "$SUBSCRIPTION"
printf 'Use an identity token to inspect it: curl -H "Authorization: Bearer $(gcloud auth print-identity-token)" "%s/api/dashboard"\n' "$SERVICE_URL"
