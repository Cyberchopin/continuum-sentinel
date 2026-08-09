# Continuum Sentinel

## Elevator pitch

The evidence-first control plane that catches poisoned, contradictory, and cross-tenant agent memory before it becomes an irreversible enterprise action.

## Inspiration

Enterprise agents are moving from chat windows into background workflows that deploy software, move money, delete records, and notify customers. The dangerous part is no longer a single model response. It is the context that survives between sessions, crosses agent boundaries, and quietly gains authority.

Most observability platforms explain an agent run after it happened. Most guardrails inspect one prompt or tool call at a time. We built Continuum Sentinel around a stricter idea: **memory is evidence, not authority**. Persistent context should be correlated, scored, and admitted like evidence before it can justify an irreversible action.

## What it does

Continuum Sentinel is a background governance plane for enterprise agent fleets.

1. Agents publish signed action receipts to Google Pub/Sub.
2. A private, scale-to-zero Cloud Run service correlates receipts across agents and sessions.
3. A deterministic policy engine detects cross-tenant memory, prompt injection, tool poisoning, PII exfiltration, scope escalation, contradictory memory, stale high-risk evidence, insufficient verification, and replay.
4. Only sanitized finding metadata reaches Gemini 3.5 Flash through the official Google GenAI SDK.
5. Gemini produces a structured incident narrative and remediation plan, but cannot weaken or reverse policy.
6. Firestore preserves the event ledger, agent registry, incidents, and attributable approval receipts.
7. A human security operator approves irreversible containment.

Judges can exercise that full interaction with synthetic evidence and no credentials at [the public Continuum Sentinel Judge Sandbox](https://continuum-sentinel-demo.wangshiyue1128.chatgpt.site). The sandbox is explicitly separated from the private Google Cloud worker and does not represent synthetic events as live-cloud proof.

The result is not another chatbot. It is an autonomous background control loop that watches a fleet continuously and fails closed when context stops being trustworthy.

## How we built it

- **Gemini 3.5 Flash** creates concise, structured incident explanations from redacted policy findings.
- **Google GenAI SDK for TypeScript** supplies the model interaction and JSON-schema constrained response.
- **Cloud Run** hosts the private governance service with zero minimum instances, a maximum of two instances, and a dedicated least-privilege runtime identity.
- **Pub/Sub** provides asynchronous, authenticated OIDC delivery of action receipts.
- **Firestore** stores fleet state and the end-to-end audit chain in a dedicated, removable database.
- **TypeScript + Express + Zod** implement the service boundary and strict event validation.
- **Vitest** validates the policy and service behavior.

The deterministic engine is deliberately authoritative. Gemini only receives decision, risk score, policy version, finding codes, severities, titles, and evidence counts. Raw memory values, PII, tenant IDs, event IDs, agent IDs, and tool payloads are withheld by construction and covered by tests.

## What makes it agentic

Sentinel does not wait for a user prompt. It consumes fleet events continuously, retrieves prior evidence, correlates cross-session contradictions, chooses a policy outcome, opens or updates incidents, asks Gemini for a structured operator narrative, updates the fleet registry, and escalates only the irreversible decision to a human.

Its autonomy is bounded: the background agent can observe, correlate, explain, and recommend. It cannot grant itself authority, silently downgrade a deterministic finding, or quarantine an identity without an approval receipt.

## Challenges we faced

### Making AI useful without making it authoritative

Letting a model decide whether another agent is safe creates a recursive trust problem. We separated judgment from explanation: deterministic rules own admissibility, while Gemini translates sanitized findings into an operator-ready narrative.

### Preserving privacy across fleet-wide correlation

The easiest architecture would send complete memory records to the model. We instead designed an explicit sanitization boundary and prove in tests that raw values and operational identifiers do not enter the model input.

### Building a real asynchronous cloud path

The cloud path is not decorative. Pub/Sub uses an OIDC push identity to invoke a private Cloud Run endpoint; the runtime has only Firestore access and permission to read one Gemini secret. A proof script publishes three receipts through the real event bus and fails unless Firestore reports three events and two correlated incidents.

### Production readiness without runaway cost

Cloud Run scales to zero and is capped at two instances. The Firestore database, Pub/Sub resources, service identities, service, and container image all have an explicit guarded teardown script.

## Accomplishments that we are proud of

- 100/100 deterministic gauntlet cases pass across six attack families.
- 11/11 behavioral and identity-boundary tests pass.
- Production dependency audit reports zero known vulnerabilities.
- Cross-session contradiction produces `hold_human_review`.
- Cross-tenant injection plus scope escalation and replay produces `quarantine`.
- Safe evidence remains admissible.
- Raw memory never enters Gemini input or public proof.
- Human containment is recorded as a separate approval receipt.
- In private Cloud Run mode, the approval actor is derived from the platform-verified IAM token; a request-body name cannot spoof attribution.

The 100-case result measures the deterministic policy layer only. We intentionally do not misrepresent it as a Gemini quality or live-cloud latency benchmark.

## What we learned

The hard part of enterprise agents is not generating another answer. It is designing authority boundaries around asynchronous systems that remember. The most important architectural decision was to make the model useful but non-sovereign: Gemini improves comprehension, while policy, identity, evidence, and human approval remain separately auditable.

## What's next

- Add adapters for OpenTelemetry GenAI spans and common agent runtimes.
- Expand the gauntlet from 100 synthetic cases to a public cross-framework memory-poisoning benchmark.
- Measure live Pub/Sub-to-incident latency and Gemini narrative agreement with security reviewers.
- Pilot with enterprise platform and AI governance teams.
- Add signed policy bundles, separation-of-duties rules, and organization-specific approval workflows.

## Pre-existing work disclosure

The evidence-admissibility principle was informed by the creator's earlier Continuum memory-firewall prototype. Continuum Sentinel is a separate product and codebase built during this submission period: a new Google GenAI SDK agent, Gemini integration, Pub/Sub ingestion model, Cloud Run runtime, Firestore persistence layer, fleet registry, security console, policy engine, gauntlet, tests, and deployment architecture. No AWS or CockroachDB runtime code is reused.

## Built with

`gemini-3.5-flash`, `google-genai-sdk`, `google-cloud-run`, `google-pubsub`, `google-firestore`, `typescript`, `node.js`, `express`, `zod`, `vitest`, `docker`
