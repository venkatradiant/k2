import { buildBaseData } from './base';
import { applyKiiAdditions } from './kiiAdditions';

export { KATE } from './kiiAdditions';

/** The account that can sign in. Only a SHA-256 hash of "userId:password" is kept. */
export const DEMO_ACCOUNT = {
  email: 'kate@kii.com',
  userId: 'user-1',
  passwordHash: '14ea967a1fd7712d02c62e7cff5001a074a5d9325ea4d2dae6f8f4562fe377e2',
} as const;

/** A complete, fresh copy of the sample workspace, with every date placed relative to `now`. */
export function buildSeed(now: Date = new Date()) {
  const t = now.getTime();
  const data = buildBaseData(t);
  applyKiiAdditions(data, t);
  return data;
}

export type Seed = ReturnType<typeof buildSeed>;

/** An empty workspace (same users), for the "empty" mock scenario and tests. */
export function buildEmptySeed(now: Date = new Date()): Seed {
  const seed = buildSeed(now);
  return {
    ...seed,
    clients: [],
    cases: [],
    alerts: [],
    tasks: [],
    documents: [],
    drafts: [],
    templates: [],
    connectors: [],
    auditLog: [],
    onboarding: [],
    notifications: [],
  };
}
