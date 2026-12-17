import { DAY_MS, ms, type DateLike } from '@/domain/time';
import type { AuditLogEntry } from '@/types/domain';

export type AuditFilter = 'all' | 'reveal' | 'case' | 'created' | 'ai';

export const AUDIT_FILTERS: readonly { id: AuditFilter; label: string; match: (action: string) => boolean }[] = [
  { id: 'all', label: 'All actions', match: () => true },
  { id: 'reveal', label: 'Sensitive reveals', match: (a) => a.toLowerCase().includes('reveal') },
  { id: 'case', label: 'Case actions', match: (a) => a.toLowerCase().includes('case') },
  { id: 'created', label: 'Created', match: (a) => a.toLowerCase().includes('created') },
  { id: 'ai', label: 'AI queries', match: (a) => a.toLowerCase().includes('ai') },
];

export function filterAuditLog(entries: readonly AuditLogEntry[], filter: AuditFilter, query: string): AuditLogEntry[] {
  const f = AUDIT_FILTERS.find((x) => x.id === filter) ?? AUDIT_FILTERS[0];
  const q = query.trim().toLowerCase();
  return entries
    .filter((e) => f?.match(e.action) ?? true)
    .filter((e) => !q || [e.action, e.details, e.userName].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

/** "Today", "Yesterday", or a long date. */
export function dayLabel(d: Date, now: DateLike = Date.now()): string {
  const today = new Date(ms(now));
  const yesterday = new Date(ms(now) - DAY_MS);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

/** Group entries (already sorted) by day, keeping order. */
export function groupByDay(entries: readonly AuditLogEntry[], label: (d: Date) => string): [string, AuditLogEntry[]][] {
  const groups = new Map<string, AuditLogEntry[]>();
  for (const e of entries) {
    const k = label(e.timestamp);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  return [...groups.entries()];
}
