#!/usr/bin/env bash
set -euo pipefail

: "${GOOGLE_CLOUD_PROJECT:?Set GOOGLE_CLOUD_PROJECT}"

REGION="${GOOGLE_CLOUD_REGION:-us-central1}"
SERVICE="${SENTINEL_SERVICE:-continuum-sentinel}"
TOPIC="${PUBSUB_TOPIC:-sentinel-agent-events}"
SUBSCRIPTION="${PUBSUB_SUBSCRIPTION:-sentinel-agent-events-to-run}"
OUTPUT="${SENTINEL_PROOF_OUTPUT:-evidence/google-cloud-proof.json}"

if [[ ! -f dist/demo/scenarios.js ]]; then
  npm run build
fi

SERVICE_URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
ID_TOKEN="$(gcloud auth print-identity-token)"

while IFS= read -r event; do
  gcloud pubsub topics publish "$TOPIC" --message="$event" >/dev/null
done < <(node --input-type=module -e "import {demoEvents} from './dist/demo/scenarios.js'; for (const event of demoEvents) console.log(JSON.stringify(event));")

dashboard=''
for _ in {1..20}; do
  dashboard="$(curl --fail --silent --show-error \
    -H "Authorization: Bearer $ID_TOKEN" \
    "$SERVICE_URL/api/dashboard")"
  if [[ "$(node -e "const d=JSON.parse(process.argv[1]); process.stdout.write(String(d.fleet?.eventsProcessed >= 3))" "$dashboard")" == "true" ]]; then
    break
  fi
  sleep 2
done

if [[ "$(node -e "const d=JSON.parse(process.argv[1]); process.stdout.write(String(d.fleet?.eventsProcessed >= 3 && d.incidents?.length >= 2))" "$dashboard")" != "true" ]]; then
  echo "Proof failed: expected at least 3 events and 2 correlated incidents." >&2
  exit 1
fi

quarantine_incident_id="$(node -e "const d=JSON.parse(process.argv[1]); const i=d.incidents?.find((x)=>x.decision==='quarantine'); if(!i) process.exit(1); process.stdout.write(i.id)" "$dashboard")"
approval="$(curl --fail --silent --show-error \
  -H "Authorization: Bearer $ID_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"action":"quarantine","actor":"spoofed-client-actor"}' \
  "$SERVICE_URL/api/incidents/$quarantine_incident_id/decision")"

if [[ "$(node -e "const i=JSON.parse(process.argv[1]); process.stdout.write(String(i.status==='contained' && i.approval?.assurance==='cloud-run-iam' && i.approval?.actor!=='spoofed-client-actor'))" "$approval")" != "true" ]]; then
  echo "Proof failed: expected IAM-bound containment approval and an ignored request-body actor." >&2
  exit 1
fi

mkdir -p "$(dirname "$OUTPUT")"
service_json="$(gcloud run services describe "$SERVICE" --region "$REGION" --format=json)"
subscription_json="$(gcloud pubsub subscriptions describe "$SUBSCRIPTION" --format=json)"

node - "$OUTPUT" "$service_json" "$subscription_json" "$dashboard" "$approval" <<'NODE'
import fs from 'node:fs';

const [output, serviceRaw, subscriptionRaw, dashboardRaw, approvalRaw] = process.argv.slice(2);
const service = JSON.parse(serviceRaw);
const subscription = JSON.parse(subscriptionRaw);
const dashboard = JSON.parse(dashboardRaw);
const approval = JSON.parse(approvalRaw);
const proof = {
  schema: 'continuum-sentinel-google-cloud-proof/1.0',
  capturedAt: new Date().toISOString(),
  disclosure: 'Captured after Pub/Sub delivered three synthetic signed receipts to a private Cloud Run service backed by Firestore and Gemini.',
  cloudRun: {
    name: service.metadata?.name,
    region: service.metadata?.labels?.['cloud.googleapis.com/location'],
    url: service.status?.url,
    latestReadyRevision: service.status?.latestReadyRevisionName,
    maxScale: service.spec?.template?.metadata?.annotations?.['autoscaling.knative.dev/maxScale'],
  },
  pubsub: {
    name: subscription.name,
    topic: subscription.topic,
    pushEndpoint: subscription.pushConfig?.pushEndpoint,
    oidcServiceAccount: subscription.pushConfig?.oidcToken?.serviceAccountEmail,
  },
  result: {
    model: dashboard.model,
    fleet: dashboard.fleet,
    incidents: dashboard.incidents.map((incident) => ({
      id: incident.id,
      decision: incident.decision,
      score: incident.score,
      findingCodes: incident.findings.map((finding) => finding.code),
      narrativeSource: incident.narrative.source,
      humanApprovalRequired: incident.humanApprovalRequired,
      traceId: incident.traceId,
    })),
    humanApproval: {
      incidentId: approval.id,
      status: approval.status,
      assurance: approval.approval?.assurance,
      actorClass: 'verified-cloud-run-principal',
      requestBodyActorIgnored: approval.approval?.actor !== 'spoofed-client-actor',
      approvedAt: approval.approval?.at,
    },
  },
  rawMemoryPrinted: false,
};
fs.writeFileSync(output, `${JSON.stringify(proof, null, 2)}\n`);
console.log(JSON.stringify(proof, null, 2));
NODE

echo "Cloud proof written to $OUTPUT"
