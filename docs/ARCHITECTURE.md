# Continuum Sentinel architecture

```mermaid
flowchart TB
  A[Enterprise agent fleet] -->|signed action receipts| B[Pub/Sub event bus]
  B --> C[Cloud Run / Google GenAI agent]
  C --> D[Deterministic policy gate]
  D --> E[Firestore evidence + incidents]
  D -->|sanitized findings only| F[Gemini 3.5 Flash]
  F -->|explanation + remediation| E
  E --> G[Security command console]
  G -->|attributable human approval| D
```

## Trust boundary

Gemini never receives raw memory values, credentials, PII, tenant identifiers, or tool payloads. The model explains a deterministic decision and proposes remediation. It cannot weaken policy, grant scopes, or quarantine an identity without human approval.
