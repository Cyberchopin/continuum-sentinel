# Cloud evidence checklist

Do this only in a **new dedicated Google Cloud project** with billing alerts already configured.

## Before deployment

- [ ] Confirm the project contains no unrelated resources.
- [ ] Set a small budget alert and verify the billing email.
- [ ] Create the Gemini API key secret in Secret Manager without exposing it in shell history.
- [ ] Run `npm audit --omit=dev` and `npm run check`.
- [ ] Confirm the Git commit SHA to be deployed.

## Deploy and prove

- [ ] Export `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_REGION`, and `GEMINI_SECRET_NAME`.
- [ ] Run `bash infra/deploy.sh`.
- [ ] Verify Cloud Run minimum instances `0`, maximum instances `2`, and unauthenticated access disabled.
- [ ] Run `npm run build && bash infra/capture-proof.sh`.
- [ ] Confirm proof shows `eventsProcessed >= 3`, two incidents, and `model: gemini-3.5-flash`.
- [ ] Confirm proof shows `assurance: cloud-run-iam` and `requestBodyActorIgnored: true` without printing the principal email.
- [ ] Confirm every incident narrative says `source: gemini-3.5-flash`.
- [ ] Inspect Firestore collections: `agent_events`, `incidents`, `agent_registry`.
- [ ] Record the demo without showing secrets, project number, email, or tokens.

## After recording

- [ ] Copy the redacted proof file into the public repository.
- [ ] Export any needed screenshots.
- [ ] Set `CONFIRM_PROJECT` to the exact project ID.
- [ ] Run `bash infra/destroy.sh`.
- [ ] Verify Cloud Run, Pub/Sub topic/subscription, named Firestore database, service accounts, and container image are gone.
- [ ] Check Billing and Artifact Registry manually.
- [ ] Keep the budget alert until delayed charges settle.
