import type { Alert, AlertStatus, AlertType, Case, Severity } from '@/types/domain';
import { DAY_MS, type DateLike, ms } from './time';
import { canConvert } from './cases';

export const ALERT_STATUS_TABS: readonly (AlertStatus | 'all')[] = ['all', 'New', 'Triaged', 'Linked', 'Dismissed'];

/** A new alert older than 24 hours is flagged so it cannot sit unnoticed. */
export const isStale = (a: Pick<Alert, 'status' | 'receivedAt'>, now: DateLike = Date.now()): boolean =>
  a.status === 'New' && ms(now) - ms(a.receivedAt) > DAY_MS;

export interface AlertFilters {
  query: string;
  type: AlertType | 'all';
  severity: Severity | 'all';
  status: AlertStatus | 'all';
}

export const EMPTY_ALERT_FILTERS: AlertFilters = { query: '', type: 'all', severity: 'all', status: 'all' };

export function filterAlerts(alerts: readonly Alert[], f: AlertFilters): Alert[] {
  const q = f.query.trim().toLowerCase();
  return alerts
    .filter(
      (a) => !q || [a.title, a.description, a.clientName ?? '', a.source].some((s) => s.toLowerCase().includes(q)),
    )
    .filter((a) => f.type === 'all' || a.type === f.type)
    .filter((a) => f.severity === 'all' || a.severity === f.severity)
    .filter((a) => f.status === 'all' || a.status === f.status)
    .sort((a, b) => ms(b.receivedAt) - ms(a.receivedAt));
}

export function countByStatus(alerts: readonly Alert[]): Record<AlertStatus | 'all', number> {
  const counts: Record<AlertStatus | 'all', number> = {
    all: alerts.length,
    New: 0,
    Triaged: 0,
    Linked: 0,
    Dismissed: 0,
  };
  for (const a of alerts) counts[a.status] += 1;
  return counts;
}

/** An alert on an open Pre-Victim case can be escalated into Identity Theft Remediation. */
export function canEscalate(a: Alert, cases: readonly Case[]): boolean {
  const c = a.caseId ? cases.find((x) => x.id === a.caseId) : undefined;
  return !!c && canConvert(c) && a.status !== 'Dismissed';
}

export interface TriageStep {
  label: string;
  done: boolean;
}
export const triageSteps = (a: Pick<Alert, 'clientId' | 'caseId'>): TriageStep[] => [
  { label: 'Received', done: true },
  { label: 'Linked to client', done: !!a.clientId },
  { label: 'Case opened', done: !!a.caseId },
];
