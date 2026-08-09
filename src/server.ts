import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MemoryStore } from './store/memory-store.js';
import { FirestoreStore } from './store/firestore-store.js';
import type { SentinelStore } from './store/store.js';
import { SentinelService } from './service/sentinel-service.js';
import { decodePubSubEnvelope } from './http/pubsub.js';
import { resolveApprovalIdentity } from './http/approval-identity.js';
import { demoEvents } from './demo/scenarios.js';

const store: SentinelStore = process.env.STORE_DRIVER === 'firestore' ? new FirestoreStore() : new MemoryStore();
const service = new SentinelService(store);
const app = express();
const port = Number(process.env.PORT ?? 8080);
const dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(dirname, '../../public');

app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));
app.use(express.static(publicDir, { etag: true, maxAge: '1h' }));

function requireApiKey(request: express.Request, response: express.Response, next: express.NextFunction) {
  const required = process.env.SENTINEL_API_KEY;
  if (!required || request.path === '/healthz' || request.method === 'GET') return next();
  if (request.header('x-sentinel-key') !== required) return response.status(401).json({ error: 'Unauthorized' });
  next();
}
app.use('/api', requireApiKey);

app.get('/healthz', (_request, response) => response.json({ ok: true, service: 'continuum-sentinel', policy: 'sentinel-fleet-policy/0.1' }));
app.get('/api/dashboard', async (_request, response, next) => {
  try { response.json(await service.dashboard()); } catch (error) { next(error); }
});
app.post('/api/events', async (request, response, next) => {
  try { response.status(202).json(await service.ingest(decodePubSubEnvelope(request.body))); } catch (error) { next(error); }
});
app.post('/api/demo/run', async (_request, response, next) => {
  try {
    await store.clear();
    const results = [];
    for (const event of demoEvents) results.push(await service.ingest(event));
    response.json({ processed: results.length, results, dashboard: await service.dashboard() });
  } catch (error) { next(error); }
});
app.post('/api/incidents/:id/decision', async (request, response, next) => {
  try {
    const action = request.body?.action;
    if (action !== 'quarantine' && action !== 'dismiss') return response.status(400).json({ error: 'action must be quarantine or dismiss' });
    const identity = resolveApprovalIdentity(request, request.body?.actor);
    response.json(await service.approve(request.params.id, action, identity));
  } catch (error) { next(error); }
});

app.get('*splat', (_request, response) => response.sendFile(path.join(publicDir, 'index.html')));
app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  const message = error instanceof Error ? error.message : 'Unknown error';
  response.status(400).json({ error: message });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(port, '0.0.0.0', () => console.log(`Continuum Sentinel listening on ${port}`));
}

export { app, service, store };
