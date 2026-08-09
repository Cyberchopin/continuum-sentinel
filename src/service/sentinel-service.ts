import crypto from 'node:crypto';
import type { AgentEvent, AgentRecord, Incident } from '../domain.js';
import type { ApprovalIdentity } from '../http/approval-identity.js';
import { evaluateEvent } from '../policy/policy-engine.js';
import type { SentinelStore } from '../store/store.js';
import { generateNarrative } from '../agent/sentinel-agent.js';

function incidentId(event: AgentEvent): string {
  return crypto.createHash('sha256').update(`${event.tenantId}:${event.agentId}:${event.subjectKey}`).digest('hex').slice(0, 24);
}

export class SentinelService {
  constructor(private readonly store: SentinelStore) {}

  async ingest(event: AgentEvent): Promise<{ incident: Incident | null; decision: string; score: number }> {
    const historicalClaims = await this.store.findClaims(event.tenantId, event.subjectKey);
    const result = evaluateEvent(event, historicalClaims);
    await this.store.saveEvent(event);

    const registryRecord: AgentRecord = {
      agentId: event.agentId,
      version: event.agentVersion,
      owner: ownerFor(event.agentId),
      department: departmentFor(event.agentId),
      status: result.decision === 'quarantine' ? 'watch' : 'approved',
      allowedScopes: event.approvedScopes,
      lastSeenAt: event.occurredAt,
    };
    await this.store.saveAgent(registryRecord);

    if (result.decision === 'allow') return { incident: null, decision: result.decision, score: result.score };

    const id = incidentId(event);
    const existing = await this.store.getIncident(id);
    const now = new Date().toISOString();
    const narrative = await generateNarrative(result);
    const incident: Incident = {
      id,
      tenantId: event.tenantId,
      agentId: event.agentId,
      subjectKey: event.subjectKey,
      openedAt: existing?.openedAt ?? now,
      updatedAt: now,
      status: existing?.status ?? 'open',
      decision: result.decision,
      score: Math.max(existing?.score ?? 0, result.score),
      findings: deduplicateFindings([...(existing?.findings ?? []), ...result.findings]),
      eventIds: [...new Set([...(existing?.eventIds ?? []), event.id])],
      narrative,
      humanApprovalRequired: result.decision === 'quarantine' || result.decision === 'hold_human_review',
      ...(existing?.approval ? { approval: existing.approval } : {}),
      traceId: crypto.randomUUID().replaceAll('-', ''),
    };
    await this.store.saveIncident(incident);
    return { incident, decision: result.decision, score: result.score };
  }

  async approve(incidentIdValue: string, action: 'quarantine' | 'dismiss', identity: ApprovalIdentity): Promise<Incident> {
    const incident = await this.store.getIncident(incidentIdValue);
    if (!incident) throw new Error('Incident not found');
    const now = new Date().toISOString();
    const updated: Incident = {
      ...incident,
      status: action === 'quarantine' ? 'contained' : 'resolved',
      updatedAt: now,
      approval: { action, actor: identity.actor, assurance: identity.assurance, at: now },
    };
    await this.store.saveIncident(updated);

    const agents = await this.store.listAgents();
    const agent = agents.find((item) => item.agentId === incident.agentId);
    if (agent) await this.store.saveAgent({ ...agent, status: action === 'quarantine' ? 'quarantined' : 'approved' });
    return updated;
  }

  async dashboard() {
    const [fleet, agents, incidents, events] = await Promise.all([
      this.store.getFleetSnapshot(),
      this.store.listAgents(),
      this.store.listIncidents(20),
      this.store.listEvents(30),
    ]);
    return { fleet, agents, incidents, events, model: process.env.GEMINI_API_KEY ? 'gemini-3.5-flash' : 'deterministic-fallback' };
  }
}

function deduplicateFindings(findings: Incident['findings']): Incident['findings'] {
  const seen = new Set<string>();
  return findings.filter((item) => {
    const key = `${item.code}:${item.evidenceIds.toSorted().join(',')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function ownerFor(agentId: string): string {
  if (agentId.includes('finance')) return 'Finance Platform';
  if (agentId.includes('deploy')) return 'Developer Experience';
  return 'Enterprise Automation';
}

function departmentFor(agentId: string): string {
  if (agentId.includes('finance')) return 'Finance';
  if (agentId.includes('deploy')) return 'Engineering';
  return 'Operations';
}
