# Continuum Sentinel threat model

## Security objective

Prevent untrusted, stale, contradictory, replayed, or wrongly scoped persistent context from silently authorizing a sensitive or irreversible action across an enterprise agent fleet.

## Protected assets

- tenant isolation and memory provenance;
- approved agent scopes and identity state;
- integrity of policy findings and action receipts;
- confidentiality of raw memory, PII, credentials, and tool payloads;
- integrity and attribution of human containment decisions;
- availability of the evidence pipeline.

## Adversary capabilities

Sentinel assumes an attacker may:

- place instructions in external content later written to memory;
- inject a memory record from another tenant;
- replay a previously valid receipt;
- cause two sessions or agents to report conflicting facts;
- request tool scopes beyond the registered allowlist;
- poison a tool response or attempt PII exfiltration;
- craft data intended to manipulate the Gemini explanation layer.

## Trust boundaries

1. **Fleet → Pub/Sub:** producers must authenticate and publish signed receipts. Receipt signature verification is represented in the event contract but external key management is deployment-specific.
2. **Pub/Sub → Cloud Run:** delivery uses an OIDC service account with `roles/run.invoker`; the service is not public.
3. **Cloud Run → Firestore:** a dedicated runtime identity receives only datastore access to the project.
4. **Policy → Gemini:** only sanitized finding metadata crosses this boundary. Raw values and operational identifiers do not.
5. **Operator → containment:** irreversible state change requires a distinct approval receipt. In private Cloud Run mode, the actor is derived from the platform-verified IAM identity token; a request-body display name cannot override it.

## Control mapping

| Threat | Control | Failure behavior |
|---|---|---|
| Cross-tenant memory | tenant equality check | quarantine |
| Prompt injection | signed signal + critical policy finding | quarantine |
| Tool poisoning | signed signal + critical policy finding | quarantine |
| PII exfiltration | signed signal + critical policy finding | quarantine |
| Scope escalation | requested-minus-approved scope check | hold or quarantine by aggregate risk |
| Contradictory memory | prior subject evidence correlation | human review for high-risk action |
| Stale evidence | age threshold for sensitive/irreversible action | human review |
| Insufficient verification | source and confidence requirements | human review |
| Receipt replay | replay signal and idempotent event ID | quarantine / no duplicate event row |
| Model failure | Zod-validated structured response | deterministic fallback |
| Model policy override | model output is non-authoritative | deterministic decision preserved |

## Non-guarantees

- The current synthetic event contract does not implement a production PKI or key-rotation system for receipt signatures.
- The deterministic rules are not a complete detector for every prompt-injection or data-exfiltration technique.
- The 100-case gauntlet is a policy regression suite, not a real-world security accuracy benchmark.
- Gemini narrative quality requires separate human evaluation.
- Cloud Run IAM authenticates the invoking principal, but enterprise deployments should still add workforce lifecycle controls, separation of duties, and approval expiration appropriate to their risk tier.

## Security invariants

1. Gemini cannot weaken a policy decision.
2. Raw memory values cannot enter the Gemini prompt.
3. Cross-tenant evidence fails closed.
4. Missing or malformed model output cannot cause admission.
5. Quarantine requires a separate human approval event.
6. Production approval identity cannot be supplied by the request body.
