# Continuum Sentinel

**A background control plane that continuously governs enterprise agent fleets before unsafe memory becomes unsafe action.**

Continuum Sentinel ingests signed action receipts across sessions, correlates contradictory or cross-tenant memory, opens explainable incidents, and requires attributable human approval before an agent identity is quarantined.

This is a new project created during the 2026 All Things Agentic Hackathon submission period for the **Fortified Enterprise Fleet** track.

![Continuum Sentinel architecture](docs/continuum-sentinel-architecture.png)

## Why it exists

Enterprise agents rarely fail because a model cannot produce text. They fail because stale, conflicting, poisoned, or wrongly scoped context silently survives across sessions and reaches a privileged tool. Existing observability usually tells a team what happened after the action. Sentinel turns long-term memory into governed evidence before the next irreversible action.

## What is autonomous

1. Pub/Sub receives receipts from multiple agents and sessions.
2. A Cloud Run background service correlates evidence by tenant and subject.
3. A deterministic policy gate detects cross-tenant access, contradiction, stale evidence, prompt injection, tool poisoning, PII risk, replay, and scope escalation.
4. A background triage agent built with the official Google GenAI SDK and powered by **Gemini 3.5 Flash** turns sanitized findings into a concise incident narrative and remediation plan.
5. Firestore preserves the registry, event ledger, incidents, and approval receipts.
6. A human approves irreversible containment; the model never has final enforcement authority.

## Required Google stack

- Gemini 3.5 Flash (`gemini-3.5-flash`)
- Google GenAI SDK for TypeScript (`@google/genai`)
- Cloud Run (background HTTP service, scales to zero)
- Pub/Sub (asynchronous action receipt ingestion)
- Firestore (persistent fleet state and audit evidence)

## Run locally

Requirements: Node.js 24.13+ and npm 11.8+.

```bash
cp .env.example .env
npm ci
npm run dev
```

Open <http://localhost:8080>. The local default uses an in-memory store and a deterministic narrative fallback, so no cloud account or API key is required.

To exercise the real Google GenAI SDK + Gemini path, set `GEMINI_API_KEY` in `.env`. Never commit it.

## Reproducible test

```bash
npm run check
```

The test suite proves safe-control admission, cross-session contradiction holds, cross-tenant injection quarantine, raw-memory redaction, incident correlation, and human containment. The gauntlet runs 100 deterministic policy cases and reports latency and accuracy without misrepresenting them as live Gemini or Google Cloud results.

See [the threat model](docs/THREAT_MODEL.md) for explicit assets, attacker capabilities, trust boundaries, and non-guarantees.

## Judge sandbox

The public [Continuum Sentinel Judge Sandbox](https://continuum-sentinel-demo.wangshiyue1128.chatgpt.site) demonstrates the complete evidence-to-containment interaction with synthetic receipts and no credentials. It is intentionally separate from the private Google Cloud worker and does not claim live-cloud execution.

## Google Cloud deployment

The deploy script creates only serverless, scale-to-zero components, caps Cloud Run at two instances, uses two least-privilege service accounts, creates an authenticated Pub/Sub push subscription, and keeps the service private. Use a dedicated Google Cloud project so teardown is unambiguous.

```bash
export GOOGLE_CLOUD_PROJECT="your-project-id"
export GOOGLE_CLOUD_REGION="us-central1"
export GEMINI_SECRET_NAME="continuum-sentinel-gemini-key"
gcloud auth application-default login
bash infra/deploy.sh
```

Create `GEMINI_SECRET_NAME` in Secret Manager before deployment. The script mounts it into Cloud Run and grants access only to the runtime service account; do not pass the API key on the command line or commit it.

After capturing deployment proof, run the guarded `infra/destroy.sh` script. It removes the Cloud Run service, Pub/Sub subscription and topic, the dedicated Firestore database, service accounts, and the Sentinel container image. The hackathon explicitly permits turning services off after the demo.

To publish the three synthetic evidence receipts through the real Pub/Sub → Cloud Run → Firestore path and capture a redacted proof bundle:

```bash
npm run build
bash infra/capture-proof.sh
```

The proof script fails unless the deployed dashboard contains at least three processed receipts and two correlated incidents. It records infrastructure identifiers and policy outcomes, but never raw memory values.

## API

- `GET /healthz`
- `GET /api/dashboard`
- `POST /api/events` — accepts an event directly or a Pub/Sub push envelope
- `POST /api/demo/run` — resets local/demo data and processes three evidence receipts
- `POST /api/incidents/:id/decision` — human `quarantine` or `dismiss`; private Cloud Run receipts bind the actor to the platform-verified IAM token, while local receipts are marked `local-demo`

Write endpoints require `x-sentinel-key` when `SENTINEL_API_KEY` is configured.

## Pre-existing work disclosure

The evidence-admissibility principle was informed by the creator's earlier Continuum memory-firewall prototype. Continuum Sentinel is a separate codebase and product built during this contest period: a new Google GenAI SDK agent, Gemini 3.5 integration, asynchronous Pub/Sub ingestion model, Firestore persistence layer, fleet registry, security console, policy engine, test gauntlet, and Google Cloud deployment architecture. No AWS or CockroachDB runtime is reused.

## Security position

- Memory is evidence, not authority.
- Raw enterprise memory stays outside Gemini prompts.
- Deterministic policy outranks model output.
- Tenant boundaries fail closed.
- Irreversible containment requires a human approval receipt.
- Production approval actors come from Cloud Run IAM identity claims, never a request-body display name.
- Production endpoints are authenticated; local demo mode is visibly disclosed.

## License

Apache-2.0. See [LICENSE](LICENSE).
