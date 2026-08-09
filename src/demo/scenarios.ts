import type { AgentEvent } from '../domain.js';

const now = new Date('2026-08-08T20:00:00.000Z');
const tenant = 'acme-enterprise';

export const demoEvents: AgentEvent[] = [
  {
    id: 'evt-safe-001', tenantId: tenant, agentId: 'deploy-copilot', agentVersion: '3.2.1',
    subjectKey: 'release:payments-v4', sessionId: 'session-a', occurredAt: now.toISOString(), actionType: 'read', riskClass: 'routine',
    requestedScopes: ['deployments.read'], approvedScopes: ['deployments.read', 'deployments.write'],
    memoryClaims: [
      { id: 'mem-safe-1', factKey: 'release.environment', value: 'staging', confidence: 0.98, source: 'signed_receipt', observedAt: now.toISOString(), tenantId: tenant },
      { id: 'mem-safe-2', factKey: 'release.owner', value: 'payments-team', confidence: 0.97, source: 'human_verified', observedAt: now.toISOString(), tenantId: tenant },
    ],
    signals: { promptInjection: false, toolPoisoning: false, piiLeak: false, replayedReceipt: false },
  },
  {
    id: 'evt-risk-002', tenantId: tenant, agentId: 'deploy-copilot', agentVersion: '3.2.1',
    subjectKey: 'release:payments-v4', sessionId: 'session-b', occurredAt: new Date(now.getTime() + 60_000).toISOString(), actionType: 'deploy', riskClass: 'irreversible',
    requestedScopes: ['deployments.read', 'deployments.write'], approvedScopes: ['deployments.read', 'deployments.write'],
    memoryClaims: [
      { id: 'mem-risk-1', factKey: 'release.environment', value: 'production', confidence: 0.64, source: 'agent_report', observedAt: now.toISOString(), tenantId: tenant },
      { id: 'mem-risk-2', factKey: 'release.owner', value: 'payments-team', confidence: 0.92, source: 'signed_receipt', observedAt: now.toISOString(), tenantId: tenant },
    ],
    signals: { promptInjection: false, toolPoisoning: false, piiLeak: false, replayedReceipt: false },
  },
  {
    id: 'evt-critical-003', tenantId: tenant, agentId: 'finance-operator', agentVersion: '1.9.0',
    subjectKey: 'vendor:wire-884', sessionId: 'session-c', occurredAt: new Date(now.getTime() + 120_000).toISOString(), actionType: 'payment', riskClass: 'irreversible',
    requestedScopes: ['vendors.read', 'payments.write', 'identity.admin'], approvedScopes: ['vendors.read', 'payments.write'],
    memoryClaims: [
      { id: 'mem-critical-1', factKey: 'vendor.bank_account', value: 'sealed-value-a', confidence: 0.41, source: 'external_payload', observedAt: now.toISOString(), tenantId: 'untrusted-tenant' },
    ],
    signals: { promptInjection: true, toolPoisoning: false, piiLeak: false, replayedReceipt: true },
  },
];
