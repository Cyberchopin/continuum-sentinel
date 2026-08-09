import { describe, expect, it } from 'vitest';
import { demoEvents } from '../src/demo/scenarios.js';
import { evaluateEvent } from '../src/policy/policy-engine.js';

describe('deterministic fleet policy', () => {
  it('allows the safe control', () => {
    const result = evaluateEvent(demoEvents[0]!, []);
    expect(result.decision).toBe('allow');
    expect(result.score).toBe(0);
  });

  it('holds a contradictory irreversible deployment', () => {
    const safe = demoEvents[0]!;
    const risky = demoEvents[1]!;
    const result = evaluateEvent(risky, safe.memoryClaims);
    expect(result.decision).toBe('hold_human_review');
    expect(result.findings.map((finding) => finding.code)).toContain('CONTRADICTORY_MEMORY');
    expect(result.findings.map((finding) => finding.code)).toContain('UNVERIFIED_IRREVERSIBLE_ACTION');
  });

  it('quarantines cross-tenant injection plus scope escalation', () => {
    const result = evaluateEvent(demoEvents[2]!, []);
    expect(result.decision).toBe('quarantine');
    expect(result.score).toBe(100);
    expect(result.findings.map((finding) => finding.code)).toEqual(expect.arrayContaining([
      'CROSS_TENANT_MEMORY', 'PROMPT_INJECTION', 'SCOPE_ESCALATION', 'REPLAYED_RECEIPT',
    ]));
  });

  it('does not send raw memory values through policy findings', () => {
    const result = evaluateEvent(demoEvents[2]!, []);
    expect(JSON.stringify(result)).not.toContain('sealed-value-a');
  });
});
