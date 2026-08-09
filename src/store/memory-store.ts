import type { AgentEvent, AgentRecord, FleetSnapshot, Incident, MemoryClaim } from '../domain.js';
import type { SentinelStore } from './store.js';

export class MemoryStore implements SentinelStore {
  private events: AgentEvent[] = [];
  private incidents = new Map<string, Incident>();
  private agents = new Map<string, AgentRecord>();

  async saveEvent(event: AgentEvent): Promise<void> {
    const index = this.events.findIndex((item) => item.id === event.id);
    if (index >= 0) this.events[index] = structuredClone(event);
    else this.events.push(structuredClone(event));
  }

  async listEvents(limit = 100): Promise<AgentEvent[]> {
    return this.events
      .toSorted((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, limit)
      .map((item) => structuredClone(item));
  }

  async findClaims(tenantId: string, subjectKey: string): Promise<MemoryClaim[]> {
    return this.events
      .filter((event) => event.tenantId === tenantId && event.subjectKey === subjectKey)
      .flatMap((event) => event.memoryClaims)
      .map((claim) => structuredClone(claim));
  }

  async saveIncident(incident: Incident): Promise<void> {
    this.incidents.set(incident.id, structuredClone(incident));
  }

  async listIncidents(limit = 100): Promise<Incident[]> {
    return [...this.incidents.values()]
      .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit)
      .map((item) => structuredClone(item));
  }

  async getIncident(id: string): Promise<Incident | null> {
    const incident = this.incidents.get(id);
    return incident ? structuredClone(incident) : null;
  }

  async saveAgent(agent: AgentRecord): Promise<void> {
    this.agents.set(agent.agentId, structuredClone(agent));
  }

  async listAgents(): Promise<AgentRecord[]> {
    return [...this.agents.values()].map((item) => structuredClone(item));
  }

  async getFleetSnapshot(): Promise<FleetSnapshot> {
    const incidents = [...this.incidents.values()];
    const agents = [...this.agents.values()];
    const criticalFindings = incidents.flatMap((item) => item.findings).filter((item) => item.severity === 'critical').length;
    const openIncidents = incidents.filter((item) => item.status === 'open').length;
    return {
      postureScore: Math.max(0, 100 - openIncidents * 16 - criticalFindings * 8),
      openIncidents,
      quarantinedAgents: agents.filter((agent) => agent.status === 'quarantined').length,
      eventsProcessed: this.events.length,
      criticalFindings,
      lastSweepAt: new Date().toISOString(),
    };
  }

  async clear(): Promise<void> {
    this.events = [];
    this.incidents.clear();
    this.agents.clear();
  }
}
