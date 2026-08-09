const state = { data: null };
const el = (id) => document.getElementById(id);

async function api(path, options = {}) {
  const response = await fetch(path, { headers: { 'content-type': 'application/json' }, ...options });
  if (!response.ok) throw new Error((await response.json()).error || 'Request failed');
  return response.json();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char]);
}

function render(data) {
  state.data = data;
  el('posture').textContent = data.fleet.postureScore;
  el('posture-bar').style.width = `${data.fleet.postureScore}%`;
  el('open-incidents').textContent = data.fleet.openIncidents;
  el('events-count').textContent = data.fleet.eventsProcessed;
  el('quarantined').textContent = data.fleet.quarantinedAgents;
  el('model-chip').textContent = data.model.replaceAll('-', ' ').toUpperCase();

  el('incident-list').classList.toggle('empty', data.incidents.length === 0);
  el('incident-list').innerHTML = data.incidents.length ? data.incidents.slice(0, 2).map(incidentMarkup).join('') : '<p>No active incident.</p><small>Run the evidence sequence to watch Sentinel correlate risk across sessions.</small>';
  el('incident-ledger').innerHTML = data.incidents.length ? data.incidents.map(incidentCard).join('') : '<p>No incidents yet.</p>';
  el('agent-registry').innerHTML = data.agents.length ? data.agents.map(agentCard).join('') : '<p>No registered agents yet.</p>';
  el('event-stream').innerHTML = data.events.length ? data.events.map(eventMarkup).join('') : '<div class="empty-line">Waiting for signed action receipts…</div>';
}

function incidentMarkup(item) {
  const level = item.findings.some((finding) => finding.severity === 'critical') ? 'critical' : 'medium';
  return `<article class="incident ${level}"><div class="incident-top"><span class="severity">${escapeHtml(item.decision.toUpperCase().replaceAll('_', ' '))}</span><span class="chip">RISK ${item.score}</span></div><h3>${escapeHtml(item.narrative.headline)}</h3><p>${escapeHtml(item.narrative.explanation)}</p><div class="finding-tags">${item.findings.slice(0, 5).map((finding) => `<span>${escapeHtml(finding.code)}</span>`).join('')}</div>${item.status === 'open' ? `<div class="incident-actions"><button class="decision" data-decision="quarantine" data-id="${item.id}">APPROVE QUARANTINE</button><button class="decision secondary" data-decision="dismiss" data-id="${item.id}">DISMISS</button></div>` : `<span class="status ${item.status === 'contained' ? 'quarantined' : 'approved'}">${item.status.toUpperCase()}</span>`}</article>`;
}

function incidentCard(item) {
  return `<article class="card"><div><p class="eyebrow">TRACE ${escapeHtml(item.traceId.slice(0, 12))}</p><h3>${escapeHtml(item.narrative.headline)}</h3><p>${escapeHtml(item.agentId)} · ${escapeHtml(item.subjectKey)} · ${item.eventIds.length} correlated event(s)</p></div><span class="status ${item.status === 'open' ? 'watch' : item.status === 'contained' ? 'quarantined' : 'approved'}">${item.status.toUpperCase()}</span></article>`;
}

function agentCard(item) {
  return `<article class="card"><div><p class="eyebrow">${escapeHtml(item.department)} · ${escapeHtml(item.owner)}</p><h3>${escapeHtml(item.agentId)}</h3><p>v${escapeHtml(item.version)} · ${item.allowedScopes.map(escapeHtml).join(' · ')}</p></div><span class="status ${item.status}">${item.status.toUpperCase()}</span></article>`;
}

function eventMarkup(item) {
  const critical = item.signals.promptInjection || item.memoryClaims.some((claim) => claim.tenantId !== item.tenantId);
  const risk = item.riskClass !== 'routine';
  return `<div class="event"><i class="event-dot ${critical ? 'critical' : risk ? 'risk' : ''}"></i><div><b>${escapeHtml(item.agentId)} · ${escapeHtml(item.actionType)}</b><p>${escapeHtml(item.subjectKey)} / ${escapeHtml(item.sessionId)}</p></div><time>${new Date(item.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div>`;
}

function toast(message) { const node = el('toast'); node.textContent = message; node.classList.add('show'); setTimeout(() => node.classList.remove('show'), 2500); }

document.addEventListener('click', async (event) => {
  const nav = event.target.closest('.nav');
  if (nav) {
    document.querySelectorAll('.nav').forEach((item) => item.classList.toggle('active', item === nav));
    document.querySelectorAll('.view').forEach((view) => view.classList.add('hidden'));
    el(`view-${nav.dataset.view}`).classList.remove('hidden');
  }
  const decision = event.target.closest('[data-decision]');
  if (decision) {
    const updated = await api(`/api/incidents/${decision.dataset.id}/decision`, { method: 'POST', body: JSON.stringify({ action: decision.dataset.decision, actor: 'security-operator' }) });
    toast(`Decision sealed: ${updated.status}`);
    render(await api('/api/dashboard'));
  }
});

el('run-demo').addEventListener('click', async () => {
  el('run-demo').disabled = true;
  el('run-demo').textContent = 'CORRELATING…';
  try {
    const result = await api('/api/demo/run', { method: 'POST', body: '{}' });
    render(result.dashboard);
    toast('3 receipts correlated across the fleet');
  } catch (error) { toast(error.message); }
  finally { el('run-demo').disabled = false; el('run-demo').textContent = 'RUN LIVE INCIDENT'; }
});

api('/api/dashboard').then(render).catch((error) => toast(error.message));
