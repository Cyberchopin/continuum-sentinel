import { describe, expect, it } from 'vitest';
import { demoEvents } from '../src/demo/scenarios.js';
import { SentinelService } from '../src/service/sentinel-service.js';
import { MemoryStore } from '../src/store/memory-store.js';

describe('SentinelService', () => {
  it('correlates events into fleet incidents and requires approval', async () => {
    const store = new MemoryStore();
    const service = new SentinelService(store);
    await service.ingest(demoEvents[0]!);
    const risk = await service.ingest(demoEvents[1]!);
    const critical = await service.ingest(demoEvents[2]!);

    expect(risk.incident?.humanApprovalRequired).toBe(true);
    expect(critical.incident?.decision).toBe('quarantine');
    const dashboard = await service.dashboard();
    expect(dashboard.fleet.eventsProcessed).toBe(3);
    expect(dashboard.incidents).toHaveLength(2);
  });

  it('records a human quarantine as containment', async () => {
    const store = new MemoryStore();
    const service = new SentinelService(store);
    const result = await service.ingest(demoEvents[2]!);
    const contained = await service.approve(result.incident!.id, 'quarantine', { actor: 'local-demo:judge-demo', assurance: 'local-demo' });
    expect(contained.status).toBe('contained');
    expect(contained.approval?.actor).toBe('local-demo:judge-demo');
    expect(contained.approval?.assurance).toBe('local-demo');
    expect((await service.dashboard()).fleet.quarantinedAgents).toBe(1);
  });
});
