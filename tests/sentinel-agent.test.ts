import { afterEach, describe, expect, it } from 'vitest';
import { buildSanitizedTriageInput, generateNarrative } from '../src/agent/sentinel-agent.js';
import { demoEvents } from '../src/demo/scenarios.js';
import { evaluateEvent } from '../src/policy/policy-engine.js';

afterEach(() => {
  delete process.env.GEMINI_API_KEY;
});

describe('background Gemini triage boundary', () => {
  it('withholds raw memory, tenant, agent, and event identifiers', () => {
    const result = evaluateEvent(demoEvents[2]!, []);
    const safeInput = JSON.stringify(buildSanitizedTriageInput(result));

    expect(safeInput).not.toContain('sealed-value-a');
    expect(safeInput).not.toContain('untrusted-tenant');
    expect(safeInput).not.toContain('finance-operator');
    expect(safeInput).not.toContain('evt-critical-003');
    expect(safeInput).toContain('CROSS_TENANT_MEMORY');
  });

  it('fails closed to a deterministic narrative without an API key', async () => {
    const result = evaluateEvent(demoEvents[2]!, []);
    const narrative = await generateNarrative(result);

    expect(narrative.source).toBe('deterministic-fallback');
    expect(narrative.recommendedActions).toContain('Pause the agent identity');
  });
});
