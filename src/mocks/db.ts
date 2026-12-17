// In-memory database behind the mock server. Reloading the page starts again
// from the sample data, exactly as the prototype did.
import { buildEmptySeed, buildSeed, type Seed } from '@/data/fixtures';
import { createId } from '@/domain/ids';
import type { AuditLogEntry, User } from '@/types/domain';

export type MockDb = Seed;

export function createDb(kind: 'seed' | 'empty' = 'seed', now: Date = new Date()): MockDb {
  // structuredClone keeps Date objects as Dates (JSON cloning turned them into strings in the prototype).
  return structuredClone(kind === 'empty' ? buildEmptySeed(now) : buildSeed(now));
}

export function recordAudit(
  db: MockDb,
  actor: Pick<User, 'id' | 'name'>,
  entry: { action: string; details: string; entityType?: string; entityId?: string },
  now: Date,
): AuditLogEntry {
  const record: AuditLogEntry = {
    id: createId('audit'),
    timestamp: now,
    userId: actor.id,
    userName: actor.name,
    ...entry,
  };
  db.auditLog.unshift(record);
  return record;
}
