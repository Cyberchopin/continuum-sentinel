import type { Request } from 'express';

export type ApprovalIdentity = {
  actor: string;
  assurance: 'cloud-run-iam' | 'local-demo';
};

type IdentityClaims = {
  email?: unknown;
  sub?: unknown;
};

/**
 * Cloud Run authenticates the bearer ID token before a private service receives
 * the request. We only consume its identity claims when both Cloud Run's K_SERVICE
 * marker and an explicit deployment opt-in are present. Local mode remains usable
 * for the public synthetic demo, but its receipts are visibly marked local-demo.
 */
export function resolveApprovalIdentity(request: Pick<Request, 'headers'>, actorHint?: unknown): ApprovalIdentity {
  const trustCloudRun = process.env.K_SERVICE && process.env.TRUST_CLOUD_RUN_IDENTITY === 'true';
  if (trustCloudRun) {
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) throw new Error('Verified Cloud Run operator identity required');
    const claims = decodeJwtPayload(authorization.slice('Bearer '.length));
    const email = typeof claims.email === 'string' && claims.email.length > 0 ? claims.email : null;
    const subject = typeof claims.sub === 'string' && claims.sub.length > 0 ? claims.sub : null;
    if (!email && !subject) throw new Error('Cloud Run identity token has no attributable principal');
    return { actor: email ?? `subject:${subject}`, assurance: 'cloud-run-iam' };
  }

  const displayName = typeof actorHint === 'string' && actorHint.trim() ? actorHint.trim() : 'security-reviewer';
  return { actor: `local-demo:${displayName}`, assurance: 'local-demo' };
}

function decodeJwtPayload(token: string): IdentityClaims {
  const segments = token.split('.');
  if (segments.length !== 3 || !segments[1]) throw new Error('Malformed Cloud Run identity token');
  try {
    return JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8')) as IdentityClaims;
  } catch {
    throw new Error('Malformed Cloud Run identity claims');
  }
}
