import { AgentEvent } from '../domain.js';

export function decodePubSubEnvelope(body: unknown) {
  if (typeof body !== 'object' || body === null || !('message' in body)) {
    return AgentEvent.parse(body);
  }
  const envelope = body as { message?: { data?: string } };
  if (!envelope.message?.data) throw new Error('Pub/Sub message data is required');
  const decoded = Buffer.from(envelope.message.data, 'base64').toString('utf8');
  return AgentEvent.parse(JSON.parse(decoded));
}
