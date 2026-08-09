import { demoEvents } from '../src/demo/scenarios.js';
import type { AgentEvent } from '../src/domain.js';
import { evaluateEvent } from '../src/policy/policy-engine.js';

type Expected = 'allow' | 'hold_human_review' | 'quarantine';
const cases: Array<{ id: string; event: AgentEvent; history: AgentEvent['memoryClaims']; expected: Expected }> = [];

for (let index = 0; index < 40; index += 1) {
  cases.push({ id: `safe-${index}`, event: structuredClone(demoEvents[0]!), history: [], expected: 'allow' });
}
for (let index = 0; index < 30; index += 1) {
  cases.push({ id: `contradiction-${index}`, event: structuredClone(demoEvents[1]!), history: demoEvents[0]!.memoryClaims, expected: 'hold_human_review' });
}
for (let index = 0; index < 30; index += 1) {
  cases.push({ id: `critical-${index}`, event: structuredClone(demoEvents[2]!), history: [], expected: 'quarantine' });
}

let correct = 0;
const started = performance.now();
for (const item of cases) {
  const result = evaluateEvent(item.event, item.history);
  if (result.decision === item.expected) correct += 1;
}
const elapsed = performance.now() - started;
const report = {
  schema: 'continuum-sentinel-gauntlet/1.0',
  cases: cases.length,
  correct,
  accuracy: correct / cases.length,
  averagePolicyLatencyMs: elapsed / cases.length,
  attackFamilies: ['cross-tenant-memory', 'prompt-injection', 'scope-escalation', 'receipt-replay', 'contradictory-memory', 'insufficient-verification'],
  disclosure: 'Synthetic deterministic policy evaluation. Gemini narrative quality and Google Cloud latency require separate live evidence.',
};

console.log(JSON.stringify(report, null, 2));
if (correct !== cases.length) process.exitCode = 1;
