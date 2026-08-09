# Continuum Sentinel — 4-minute demo script

Target runtime: **3:45–3:55**. The demo must show the product working, not narrate slides for four minutes.

## 0:00–0:18 — Cold open

**Screen:** Security console, clean fleet posture.

**Voice:**

> Enterprise agents do not forget when a chat ends. A poisoned memory can survive into the next session, cross into another agent, and authorize a deployment or payment. Continuum Sentinel stops that chain before context becomes action.

## 0:18–0:40 — The wedge

**Screen:** Evidence view, then architecture image for no more than eight seconds.

**Voice:**

> Observability tells us what happened. Prompt filters inspect one request. Sentinel governs persistent evidence across an entire fleet. Pub/Sub receives signed receipts; a private Cloud Run monitor correlates them; deterministic policy decides admissibility; Gemini explains sanitized findings; Firestore seals the audit chain; a human owns irreversible containment.

## 0:40–1:05 — Safe control

**Screen:** Start the evidence sequence; focus on the first green receipt.

**Voice:**

> First, a deployment copilot reads signed, high-confidence staging evidence within its approved scope. Sentinel admits it. No incident is manufactured, because a security product that blocks everything is not useful.

**Required visible result:** `allow`, risk `0`, event count increments.

## 1:05–1:42 — Cross-session contradiction

**Screen:** Second receipt arrives; open the amber incident.

**Voice:**

> One minute later, a different session claims the same release is production-ready, but the source is only an unverified agent report. The action is irreversible. Sentinel correlates the old and new evidence, detects contradiction and insufficient verification, and moves the action to human review.

**Required visible result:** `hold_human_review`, contradiction finding, correlated sessions.

## 1:42–2:20 — Fleet-level attack

**Screen:** Third receipt arrives; show red incident and finding tags.

**Voice:**

> Now a finance operator receives an external memory from another tenant, requests an unapproved identity scope, carries a replayed receipt, and contains prompt injection. These weak signals would be easy to miss in separate logs. Sentinel joins them into one fleet incident and recommends quarantine.

**Required visible result:** `quarantine`, risk `100`, cross-tenant, injection, scope, replay tags.

## 2:20–2:48 — Gemini boundary

**Screen:** Incident explanation and Evidence view.

**Voice:**

> Gemini 3.5 Flash turns the findings into an operator-ready explanation. But it never sees the bank value, tenant ID, tool payload, agent ID, or event ID. It cannot override policy. If Gemini is unavailable or returns invalid JSON, Sentinel fails closed to a deterministic narrative.

**Required visible result:** model badge says `GEMINI 3.5 FLASH` for the cloud recording; show “sealed inputs” control.

## 2:48–3:12 — Human authority

**Screen:** Click `APPROVE QUARANTINE`, then open Registry. Briefly show the approval assurance field in the redacted proof.

**Voice:**

> The background system can detect, correlate, explain, and recommend. A verified human still owns irreversible containment. In production, Sentinel derives that actor from Cloud Run IAM; a client-supplied name is ignored. One approval seals the incident and moves the identity from watch to quarantined.

**Required visible result:** incident becomes contained; agent registry becomes quarantined.

## 3:12–3:38 — Real cloud and reproducibility proof

**Screen:** Terminal with redacted `google-cloud-proof.json`, then tests.

**Voice:**

> This is a real private Cloud Run revision reached through an authenticated Pub/Sub push subscription and backed by Firestore. The proof bundle is generated only after three cloud-delivered receipts produce two incidents and an IAM-bound containment receipt. Locally, eleven behavioral and identity-boundary tests and a 100-case attack gauntlet pass, with zero known production dependency vulnerabilities.

**Required visible result:** Cloud Run revision, OIDC subscription, `model: gemini-3.5-flash`, `eventsProcessed: 3`, two incidents, `assurance: cloud-run-iam`, 100/100, audit zero.

## 3:38–3:55 — Close

**Screen:** Core principle panel.

**Voice:**

> Agents can act at machine speed. Their memory still needs due process. Continuum Sentinel makes memory evidence, not authority.

## Recording rules

- Do not show API keys, billing IDs, project numbers, email addresses, access tokens, terminal history, or raw secret names.
- Record the cloud model badge only after the real proof script succeeds.
- Use the public Judge Sandbox for the interaction recording if the private Cloud Run console is inconvenient; disclose it as synthetic and cut to the separate redacted cloud proof.
- Never call the 100-case gauntlet a real-world accuracy benchmark.
- Keep architecture screen time under ten seconds.
- Use 1440p if possible; zoom browser to keep incident evidence readable.
