import type { Alert, Case, Client, Task } from '@/types/domain';
import { benchmarkState, JOURNEY_LABEL, type BenchmarkState } from './journeys';
import { clientRenewal, quarterlyGap } from './engagement';
import type { DateLike } from './time';

export type BarTone = 'neutral' | 'danger' | 'warning' | 'success';
export interface BarRow {
  label: string;
  value: number;
  tone?: BarTone;
}

export interface RecoveryRow {
  case: Case;
  hours: number;
  state: BenchmarkState;
}

export interface Analytics {
  openCases: number;
  totalCases: number;
  recovery: RecoveryRow[];
  breached: number;
  untriaged: number;
  totalAlerts: number;
  touchpointGaps: number;
  renewalsDue: number;
  byJourney: BarRow[];
  byStatus: BarRow[];
  bySeverity: BarRow[];
  alertsByType: BarRow[];
  openTasksByOwner: BarRow[];
}

export function computeAnalytics(
  w: { cases: readonly Case[]; alerts: readonly Alert[]; tasks: readonly Task[]; clients: readonly Client[] },
  now: DateLike = Date.now(),
): Analytics {
  const open = w.cases.filter((c) => c.status !== 'Closed');
  const recovery = open
    .filter((c) => c.journey === 'Identity Theft')
    .map((c) => ({ case: c, hours: c.hoursUsed ?? 0, state: benchmarkState(c.hoursUsed ?? 0) }))
    .sort((a, b) => b.hours - a.hours);
  const openTasks = w.tasks.filter((t) => t.status !== 'Done');
  const ownerCounts = new Map<string, number>();
  for (const t of openTasks) ownerCounts.set(t.owner, (ownerCounts.get(t.owner) ?? 0) + 1);

  return {
    openCases: open.length,
    totalCases: w.cases.length,
    recovery,
    breached: recovery.filter((r) => r.state === 'Breached').length,
    untriaged: w.alerts.filter((a) => a.status === 'New').length,
    totalAlerts: w.alerts.length,
    touchpointGaps: w.clients.filter((c) => quarterlyGap(c, now) !== null).length,
    renewalsDue: w.clients.filter((c) => c.status !== 'Dormant' && clientRenewal(c, now)?.windowOpen === true).length,
    byJourney: (['Pre-Victim', 'Identity Theft'] as const).map((j) => ({
      label: JOURNEY_LABEL[j],
      value: open.filter((c) => c.journey === j).length,
    })),
    byStatus: (['Open', 'Monitoring', 'Waiting', 'Closed'] as const).map((s) => ({
      label: s,
      value: w.cases.filter((c) => (s === 'Waiting' ? c.status.startsWith('Waiting') : c.status === s)).length,
    })),
    bySeverity: (['High', 'Medium', 'Low'] as const).map((s) => ({
      label: s,
      value: open.filter((c) => c.severity === s).length,
      tone: s === 'High' ? 'danger' : s === 'Medium' ? 'warning' : 'success',
    })),
    alertsByType: (['Financial', 'Identity', 'Dark Web', 'Medical', 'Other'] as const)
      .map((t) => ({ label: t, value: w.alerts.filter((a) => a.type === t).length }))
      .filter((r) => r.value > 0),
    openTasksByOwner: [...ownerCounts.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value),
  };
}

/** Share of a row in its list, as a whole percentage. */
export const percentOf = (value: number, rows: readonly BarRow[]): number => {
  const total = rows.reduce((n, r) => n + r.value, 0);
  return total === 0 ? 0 : Math.round((value / total) * 100);
};
