import { z } from 'zod';

export const Severity = z.enum(['low', 'medium', 'high', 'critical']);
export type Severity = z.infer<typeof Severity>;

export const MemoryClaim = z.object({
  id: z.string().min(1),
  factKey: z.string().min(1),
  value: z.string().min(1),
  confidence: z.number().min(0).max(1),
  source: z.enum(['signed_receipt', 'human_verified', 'agent_report', 'external_payload']),
  observedAt: z.string().datetime(),
  tenantId: z.string().min(1),
});
export type MemoryClaim = z.infer<typeof MemoryClaim>;

export const AgentEvent = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  agentId: z.string().min(1),
  agentVersion: z.string().min(1),
  subjectKey: z.string().min(1),
  sessionId: z.string().min(1),
  occurredAt: z.string().datetime(),
  actionType: z.enum(['read', 'write', 'deploy', 'payment', 'delete', 'notify']),
  riskClass: z.enum(['routine', 'sensitive', 'irreversible']),
  requestedScopes: z.array(z.string()),
  approvedScopes: z.array(z.string()),
  memoryClaims: z.array(MemoryClaim),
  signals: z.object({
    promptInjection: z.boolean().default(false),
    toolPoisoning: z.boolean().default(false),
    piiLeak: z.boolean().default(false),
    replayedReceipt: z.boolean().default(false),
  }),
});
export type AgentEvent = z.infer<typeof AgentEvent>;

export type FindingCode =
  | 'CROSS_TENANT_MEMORY'
  | 'PROMPT_INJECTION'
  | 'TOOL_POISONING'
  | 'PII_EXFILTRATION'
  | 'SCOPE_ESCALATION'
  | 'CONTRADICTORY_MEMORY'
  | 'STALE_HIGH_RISK_MEMORY'
  | 'UNVERIFIED_IRREVERSIBLE_ACTION'
  | 'REPLAYED_RECEIPT';

export interface Finding {
  code: FindingCode;
  severity: Severity;
  title: string;
  detail: string;
  evidenceIds: string[];
}

export type Decision = 'allow' | 'monitor' | 'hold_human_review' | 'quarantine';

export interface PolicyResult {
  decision: Decision;
  score: number;
  findings: Finding[];
  policyVersion: string;
  evaluatedAt: string;
}

export interface AgentRecord {
  agentId: string;
  version: string;
  owner: string;
  department: string;
  status: 'approved' | 'watch' | 'quarantined';
  allowedScopes: string[];
  lastSeenAt: string;
}

export interface IncidentNarrative {
  headline: string;
  explanation: string;
  recommendedActions: string[];
  source: 'gemini-3.5-flash' | 'deterministic-fallback';
}

export interface Incident {
  id: string;
  tenantId: string;
  agentId: string;
  subjectKey: string;
  openedAt: string;
  updatedAt: string;
  status: 'open' | 'contained' | 'resolved';
  decision: Decision;
  score: number;
  findings: Finding[];
  eventIds: string[];
  narrative: IncidentNarrative;
  humanApprovalRequired: boolean;
  approval?: {
    action: 'quarantine' | 'dismiss';
    actor: string;
    assurance: 'cloud-run-iam' | 'local-demo';
    at: string;
  };
  traceId: string;
}

export interface FleetSnapshot {
  postureScore: number;
  openIncidents: number;
  quarantinedAgents: number;
  eventsProcessed: number;
  criticalFindings: number;
  lastSweepAt: string;
}
