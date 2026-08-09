import type { AgentEvent, AgentRecord, FleetSnapshot, Incident, MemoryClaim } from '../domain.js';

export interface SentinelStore {
  saveEvent(event: AgentEvent): Promise<void>;
  listEvents(limit?: number): Promise<AgentEvent[]>;
  findClaims(tenantId: string, subjectKey: string): Promise<MemoryClaim[]>;
  saveIncident(incident: Incident): Promise<void>;
  listIncidents(limit?: number): Promise<Incident[]>;
  getIncident(id: string): Promise<Incident | null>;
  saveAgent(agent: AgentRecord): Promise<void>;
  listAgents(): Promise<AgentRecord[]>;
  getFleetSnapshot(): Promise<FleetSnapshot>;
  clear(): Promise<void>;
}
