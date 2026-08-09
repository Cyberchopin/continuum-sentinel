import { Firestore } from '@google-cloud/firestore';
import type { AgentEvent, AgentRecord, FleetSnapshot, Incident, MemoryClaim } from '../domain.js';
import type { SentinelStore } from './store.js';

export class FirestoreStore implements SentinelStore {
  private readonly db: Firestore;

  constructor(
    projectId = process.env.GOOGLE_CLOUD_PROJECT,
    databaseId = process.env.FIRESTORE_DATABASE_ID,
  ) {
    const settings = {
      ...(projectId ? { projectId } : {}),
      ...(databaseId ? { databaseId } : {}),
    };
    this.db = new Firestore(Object.keys(settings).length ? settings : undefined);
  }

  async saveEvent(event: AgentEvent): Promise<void> {
    await this.db.collection('agent_events').doc(event.id).set(event);
  }

  async listEvents(limit = 100): Promise<AgentEvent[]> {
    const snapshot = await this.db.collection('agent_events').orderBy('occurredAt', 'desc').limit(limit).get();
    return snapshot.docs.map((doc) => doc.data() as AgentEvent);
  }

  async findClaims(tenantId: string, subjectKey: string): Promise<MemoryClaim[]> {
    const snapshot = await this.db.collection('agent_events').where('tenantId', '==', tenantId).where('subjectKey', '==', subjectKey).get();
    return snapshot.docs.flatMap((doc) => (doc.data() as AgentEvent).memoryClaims);
  }

  async saveIncident(incident: Incident): Promise<void> {
    await this.db.collection('incidents').doc(incident.id).set(incident);
  }

  async listIncidents(limit = 100): Promise<Incident[]> {
    const snapshot = await this.db.collection('incidents').orderBy('updatedAt', 'desc').limit(limit).get();
    return snapshot.docs.map((doc) => doc.data() as Incident);
  }

  async getIncident(id: string): Promise<Incident | null> {
    const snapshot = await this.db.collection('incidents').doc(id).get();
    return snapshot.exists ? (snapshot.data() as Incident) : null;
  }

  async saveAgent(agent: AgentRecord): Promise<void> {
    await this.db.collection('agent_registry').doc(agent.agentId).set(agent);
  }

  async listAgents(): Promise<AgentRecord[]> {
    const snapshot = await this.db.collection('agent_registry').get();
    return snapshot.docs.map((doc) => doc.data() as AgentRecord);
  }

  async getFleetSnapshot(): Promise<FleetSnapshot> {
    const [events, incidents, agents] = await Promise.all([this.listEvents(500), this.listIncidents(500), this.listAgents()]);
    const criticalFindings = incidents.flatMap((item) => item.findings).filter((item) => item.severity === 'critical').length;
    const openIncidents = incidents.filter((item) => item.status === 'open').length;
    return {
      postureScore: Math.max(0, 100 - openIncidents * 16 - criticalFindings * 8),
      openIncidents,
      quarantinedAgents: agents.filter((agent) => agent.status === 'quarantined').length,
      eventsProcessed: events.length,
      criticalFindings,
      lastSweepAt: new Date().toISOString(),
    };
  }

  async clear(): Promise<void> {
    for (const collection of ['agent_events', 'incidents', 'agent_registry']) {
      const snapshot = await this.db.collection(collection).limit(500).get();
      if (!snapshot.empty) {
        const batch = this.db.batch();
        snapshot.docs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    }
  }
}
