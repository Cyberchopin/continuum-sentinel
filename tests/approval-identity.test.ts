import { afterEach, describe, expect, it } from 'vitest';
import { resolveApprovalIdentity } from '../src/http/approval-identity.js';

const originalService = process.env.K_SERVICE;
const originalTrust = process.env.TRUST_CLOUD_RUN_IDENTITY;

afterEach(() => {
  if (originalService === undefined) delete process.env.K_SERVICE; else process.env.K_SERVICE = originalService;
  if (originalTrust === undefined) delete process.env.TRUST_CLOUD_RUN_IDENTITY; else process.env.TRUST_CLOUD_RUN_IDENTITY = originalTrust;
});

function requestWith(token?: string) {
  return { headers: token ? { authorization: `Bearer ${token}` } : {} };
}

function unsignedTestToken(claims: object): string {
  return `${Buffer.from('{}').toString('base64url')}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.platform-verified`;
}

describe('approval identity boundary', () => {
  it('marks local display names as demo-only identities', () => {
    delete process.env.K_SERVICE;
    expect(resolveApprovalIdentity(requestWith(), 'reviewer')).toEqual({ actor: 'local-demo:reviewer', assurance: 'local-demo' });
  });

  it('binds a private Cloud Run approval to the IAM email claim', () => {
    process.env.K_SERVICE = 'continuum-sentinel';
    process.env.TRUST_CLOUD_RUN_IDENTITY = 'true';
    const token = unsignedTestToken({ sub: '10987654321', email: 'reviewer@example.com' });
    expect(resolveApprovalIdentity(requestWith(token), 'spoofed-body-name')).toEqual({ actor: 'reviewer@example.com', assurance: 'cloud-run-iam' });
  });

  it('fails closed when Cloud Run identity is missing', () => {
    process.env.K_SERVICE = 'continuum-sentinel';
    process.env.TRUST_CLOUD_RUN_IDENTITY = 'true';
    expect(() => resolveApprovalIdentity(requestWith(), 'spoofed-body-name')).toThrow(/verified cloud run operator identity required/i);
  });
});
