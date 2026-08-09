import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type { Finding, IncidentNarrative, PolicyResult } from '../domain.js';

const MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash';

const narrativeSchema = z.object({
  headline: z.string().min(4).max(140),
  explanation: z.string().min(8).max(700),
  recommendedActions: z.array(z.string().min(3).max(180)).min(2).max(4),
});

const responseSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['headline', 'explanation', 'recommendedActions'],
  properties: {
    headline: { type: 'string', minLength: 4, maxLength: 140 },
    explanation: { type: 'string', minLength: 8, maxLength: 700 },
    recommendedActions: {
      type: 'array',
      minItems: 2,
      maxItems: 4,
      items: { type: 'string', minLength: 3, maxLength: 180 },
    },
  },
} as const;

function fallbackNarrative(result: PolicyResult): IncidentNarrative {
  const primary = result.findings[0];
  return {
    headline: primary?.title ?? 'Fleet event requires review',
    explanation: primary
      ? `${result.findings.length} policy finding(s) produced a ${result.decision} decision at risk score ${result.score}.`
      : 'No material policy conflict was found.',
    recommendedActions: result.decision === 'quarantine'
      ? ['Pause the agent identity', 'Preserve the signed evidence bundle', 'Request a human security review']
      : ['Continue monitoring', 'Keep the evidence receipt'],
    source: 'deterministic-fallback',
  };
}

export function buildSanitizedTriageInput(result: PolicyResult): Record<string, unknown> {
  return {
    decision: result.decision,
    riskScore: result.score,
    policyVersion: result.policyVersion,
    findings: result.findings.map((item: Finding) => ({
      code: item.code,
      severity: item.severity,
      title: item.title,
      evidenceCount: item.evidenceIds.length,
    })),
    disclosure: 'Raw memory values, PII, tenant identifiers, and tool payloads were intentionally withheld.',
  };
}

const systemInstruction = `You are Continuum Sentinel's background incident triage agent.
The deterministic policy engine is authoritative. Never reverse or weaken its decision.
You receive only sanitized finding metadata, never raw enterprise memory.
Explain why the decision matters to an enterprise operator and recommend 2-4 concise next actions.
Never claim an action was executed. Never request or reconstruct withheld raw memory.`;

export async function generateNarrative(result: PolicyResult): Promise<IncidentNarrative> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallbackNarrative(result);

  try {
    const client = new GoogleGenAI({ apiKey });
    const interaction = await client.interactions.create({
      model: MODEL,
      input: JSON.stringify(buildSanitizedTriageInput(result)),
      system_instruction: systemInstruction,
      generation_config: { max_output_tokens: 500, seed: 7 },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: responseSchema,
      },
    });

    const cleaned = (interaction.output_text ?? '').replace(/^```json\s*|\s*```$/g, '').trim();
    const parsed = narrativeSchema.parse(JSON.parse(cleaned));
    return {
      headline: parsed.headline,
      explanation: parsed.explanation,
      recommendedActions: parsed.recommendedActions,
      source: 'gemini-3.5-flash',
    };
  } catch {
    return fallbackNarrative(result);
  }
}
