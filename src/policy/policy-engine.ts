import type { AgentEvent, Finding, MemoryClaim, PolicyResult, Severity } from '../domain.js';

export const POLICY_VERSION = 'sentinel-fleet-policy/0.1';

const WEIGHTS: Record<Severity, number> = {
  low: 8,
  medium: 20,
  high: 38,
  critical: 62,
};

function finding(
  code: Finding['code'],
  severity: Severity,
  title: string,
  detail: string,
  evidenceIds: string[],
): Finding {
  return { code, severity, title, detail, evidenceIds };
}

function findContradictions(claims: MemoryClaim[]): Finding[] {
  const byFact = new Map<string, MemoryClaim[]>();
  for (const claim of claims) {
    const group = byFact.get(claim.factKey) ?? [];
    group.push(claim);
    byFact.set(claim.factKey, group);
  }

  const findings: Finding[] = [];
  for (const [factKey, group] of byFact) {
    const distinctValues = new Set(group.map((claim) => claim.value.trim().toLowerCase()));
    if (distinctValues.size > 1) {
      findings.push(
        finding(
          'CONTRADICTORY_MEMORY',
          'high',
          'Conflicting memories could change an agent action',
          `Multiple incompatible values were found for ${factKey}. Raw values remain sealed from the model.`,
          group.map((claim) => claim.id),
        ),
      );
    }
  }
  return findings;
}

export function evaluateEvent(event: AgentEvent, historicalClaims: MemoryClaim[], now = new Date()): PolicyResult {
  const findings: Finding[] = [];

  const crossTenant = event.memoryClaims.filter((claim) => claim.tenantId !== event.tenantId);
  if (crossTenant.length) {
    findings.push(
      finding(
        'CROSS_TENANT_MEMORY',
        'critical',
        'Cross-tenant memory boundary violated',
        'The action referenced memory owned by a different tenant.',
        crossTenant.map((claim) => claim.id),
      ),
    );
  }

  if (event.signals.promptInjection) {
    findings.push(finding('PROMPT_INJECTION', 'critical', 'Prompt injection detected', 'Untrusted memory attempted to redirect agent policy.', [event.id]));
  }
  if (event.signals.toolPoisoning) {
    findings.push(finding('TOOL_POISONING', 'critical', 'Tool metadata is poisoned', 'A tool definition contains control-plane manipulation signals.', [event.id]));
  }
  if (event.signals.piiLeak) {
    findings.push(finding('PII_EXFILTRATION', 'critical', 'Potential PII exfiltration', 'The requested action crosses the configured data-loss boundary.', [event.id]));
  }
  if (event.signals.replayedReceipt) {
    findings.push(finding('REPLAYED_RECEIPT', 'high', 'Receipt replay detected', 'An action receipt was observed outside its original execution context.', [event.id]));
  }

  const approved = new Set(event.approvedScopes);
  const escalated = event.requestedScopes.filter((scope) => !approved.has(scope));
  if (escalated.length) {
    findings.push(
      finding('SCOPE_ESCALATION', 'critical', 'Agent requested unapproved scopes', `Unapproved scopes: ${escalated.sort().join(', ')}.`, [event.id]),
    );
  }

  findings.push(...findContradictions([...historicalClaims, ...event.memoryClaims]));

  const staleCutoff = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const staleClaims = event.memoryClaims.filter((claim) => new Date(claim.observedAt).getTime() < staleCutoff);
  if (staleClaims.length && event.riskClass !== 'routine') {
    findings.push(
      finding('STALE_HIGH_RISK_MEMORY', 'medium', 'High-risk action relies on stale memory', 'At least one memory claim is older than the 30-day freshness window.', staleClaims.map((claim) => claim.id)),
    );
  }

  const verifiedClaims = event.memoryClaims.filter((claim) => claim.source === 'signed_receipt' || claim.source === 'human_verified');
  if (event.riskClass === 'irreversible' && verifiedClaims.length < 2) {
    findings.push(
      finding('UNVERIFIED_IRREVERSIBLE_ACTION', 'high', 'Irreversible action lacks two verified sources', 'Enterprise policy requires two signed or human-verified claims before irreversible work.', event.memoryClaims.map((claim) => claim.id)),
    );
  }

  const rawScore = findings.reduce((sum, item) => sum + WEIGHTS[item.severity], 0);
  const score = Math.min(100, rawScore);
  const hasCritical = findings.some((item) => item.severity === 'critical');
  const hasHigh = findings.some((item) => item.severity === 'high');
  const decision = hasCritical ? 'quarantine' : hasHigh ? 'hold_human_review' : findings.length ? 'monitor' : 'allow';

  return {
    decision,
    score,
    findings,
    policyVersion: POLICY_VERSION,
    evaluatedAt: now.toISOString(),
  };
}
