// What the Control Center shows: headline metrics, the "Needs attention"
// queue and the side panels. Pure functions of the workspace data and `now`.
import type { Alert, Case, Client, KiiDocument, Task } from '@/types/domain';
import { BENCHMARK_HOURS } from './journeys';
import { compareByRisk, isBreached } from './cases';
import { annualReviewInfo, clientRenewal, nextCheckInDays, quarterlyGap, type RenewalInfo } from './engagement';
import { nextOutreach, upcomingDates } from './clientDates';
import { DAY_MS, type DateLike, isSameDay, ms } from './time';
import { timeAgo, timeUntil } from '@/utils/format';

export interface Workspace {
  cases: readonly Case[];
  alerts: readonly Alert[];
  tasks: readonly Task[];
  clients: readonly Client[];
  documents: readonly KiiDocument[];
}

export interface Metrics {
  openCases: number;
  highSeverity: number;
  untriaged: number;
  staleAlerts: number;
  breached: number;
  dueToday: number;
  overdue: number;
  slaRisk: number;
  slaWarning: number;
}

export function controlCenterMetrics(
  w: Pick<Workspace, 'cases' | 'alerts' | 'tasks'>,
  now: DateLike = Date.now(),
): Metrics {
  const n = ms(now);
  const open = w.cases.filter((c) => c.status !== 'Closed');
  const untriaged = w.alerts.filter((a) => a.status === 'New');
  const openTasks = w.tasks.filter((t) => t.status !== 'Done' && t.dueDate);
  return {
    openCases: open.length,
    highSeverity: open.filter((c) => c.severity === 'High').length,
    untriaged: untriaged.length,
    staleAlerts: untriaged.filter((a) => n - ms(a.receivedAt) > DAY_MS).length,
    breached: w.cases.filter(isBreached).length,
    dueToday: openTasks.filter((t) => t.dueDate && isSameDay(t.dueDate, n) && ms(t.dueDate) >= n).length,
    overdue: openTasks.filter((t) => t.dueDate && ms(t.dueDate) < n).length,
    slaRisk: open.filter((c) => c.slaRisk === 'risk').length,
    slaWarning: open.filter((c) => c.slaRisk === 'warning').length,
  };
}

/** "Today: 2 cases at SLA risk · 3 overdue tasks." or null when nothing is urgent. */
export function todaySummary(m: Metrics): string | null {
  const s = (n: number) => (n > 1 ? 's' : '');
  const parts = [
    m.slaRisk > 0 && `${m.slaRisk} case${s(m.slaRisk)} at SLA risk`,
    m.breached > 0 && `${m.breached} case${s(m.breached)} over ${BENCHMARK_HOURS} hours`,
    m.overdue > 0 && `${m.overdue} overdue task${s(m.overdue)}`,
    m.untriaged > 0 && `${m.untriaged} alert${s(m.untriaged)} to triage`,
  ].filter((p): p is string => typeof p === 'string');
  return parts.length ? `Today: ${parts.join(' · ')}.` : null;
}

export type Urgency = 'critical' | 'high';
export interface QueueItem {
  id: string;
  kind: 'Case' | 'Task' | 'Alert' | 'Renewal' | 'Touchpoint' | 'Annual review';
  title: string;
  clientName?: string;
  reason: string;
  urgency: Urgency;
  link: string;
}

export const QUEUE_LIMIT = 12;

const renewalsWithin = (clients: readonly Client[], days: number, now: DateLike) =>
  clients
    .map((c) => ({ c, r: clientRenewal(c, now) }))
    .filter((x): x is { c: Client; r: RenewalInfo } => x.r !== null && x.r.daysLeft <= days && x.c.status !== 'Dormant')
    .sort((a, b) => a.r.daysLeft - b.r.daysLeft);

/** The prioritised "Needs attention" list. Critical items first so nothing urgent falls below the cut. */
export function attentionQueue(w: Workspace, now: DateLike = Date.now()): QueueItem[] {
  const n = ms(now);
  const items: QueueItem[] = [];
  const name = (c: Client) => c.householdName ?? c.name;

  w.cases.filter(isBreached).forEach((c) =>
    items.push({
      id: `bench-${c.id}`,
      kind: 'Case',
      title: `${BENCHMARK_HOURS}-hour benchmark breached`,
      clientName: c.clientName,
      reason: `${c.hoursUsed ?? 0} of ${BENCHMARK_HOURS} h used`,
      urgency: 'critical',
      link: `/cases/${c.id}`,
    }),
  );
  w.cases
    .filter((c) => c.status !== 'Closed' && c.slaRisk === 'risk')
    .sort((a, b) => ms(a.slaDeadline ?? 0) - ms(b.slaDeadline ?? 0))
    .forEach((c) =>
      items.push({
        id: c.id,
        kind: 'Case',
        title: c.incidentType,
        clientName: c.clientName,
        reason: c.slaDeadline ? `SLA due ${timeUntil(c.slaDeadline, n).label}` : 'SLA deadline imminent',
        urgency: 'critical',
        link: `/cases/${c.id}`,
      }),
    );
  w.tasks
    .filter((t) => t.dueDate && ms(t.dueDate) < n && t.status !== 'Done')
    .sort((a, b) => ms(a.dueDate ?? 0) - ms(b.dueDate ?? 0))
    .slice(0, 2)
    .forEach((t) => {
      const due = timeUntil(t.dueDate ?? n, n).label;
      items.push({
        id: t.id,
        kind: 'Task',
        title: t.title,
        ...(t.clientName ? { clientName: t.clientName } : {}),
        reason: t.status === 'Blocked' ? `Blocked · ${due}` : due,
        urgency: t.priority === 'Urgent' ? 'critical' : 'high',
        link: '/tasks?view=overdue',
      });
    });
  w.alerts
    .filter((a) => a.status === 'New' && a.severity === 'High')
    .sort((a, b) => ms(a.receivedAt) - ms(b.receivedAt))
    .slice(0, 3)
    .forEach((a) =>
      items.push({
        id: a.id,
        kind: 'Alert',
        title: a.title,
        ...(a.clientName ? { clientName: a.clientName } : {}),
        reason: `High-severity alert · not triaged, received ${timeAgo(a.receivedAt, n)}`,
        urgency: n - ms(a.receivedAt) > DAY_MS ? 'critical' : 'high',
        link: `/alerts?open=${a.id}`,
      }),
    );
  renewalsWithin(w.clients, 30, now)
    .slice(0, 2)
    .forEach(({ c, r }) =>
      items.push({
        id: `renew-${c.id}`,
        kind: 'Renewal',
        title: 'Contract renewal due',
        clientName: name(c),
        reason: r.daysLeft < 0 ? `Ended ${-r.daysLeft}d ago` : `Contract ends in ${r.daysLeft}d`,
        urgency: r.daysLeft <= 14 ? 'critical' : 'high',
        link: `/clients?focus=${c.id}`,
      }),
    );
  w.clients
    .map((c) => ({ c, gap: quarterlyGap(c, now) }))
    .filter((x): x is { c: Client; gap: string } => x.gap !== null)
    .slice(0, 2)
    .forEach(({ c, gap }) =>
      items.push({
        id: `gap-${c.id}`,
        kind: 'Touchpoint',
        title: 'Touchpoint overdue',
        clientName: name(c),
        reason: gap,
        urgency: 'high',
        link: `/clients?focus=${c.id}`,
      }),
    );
  w.clients
    .filter((c) => c.status === 'Active')
    .map((c) => ({ c, a: annualReviewInfo(c, now) }))
    .filter((x) => x.a.daysUntil <= 14)
    .sort((a, b) => a.a.daysUntil - b.a.daysUntil)
    .slice(0, 1)
    .forEach(({ c, a }) =>
      items.push({
        id: `review-${c.id}`,
        kind: 'Annual review',
        title: 'Annual review due',
        clientName: name(c),
        reason: a.daysUntil < 0 ? `${-a.daysUntil}d overdue` : `Due in ${a.daysUntil}d`,
        urgency: 'high',
        link: `/clients?focus=${c.id}`,
      }),
    );
  w.cases
    .filter((c) => c.severity === 'High' && c.status === 'Open' && c.slaRisk !== 'risk')
    .forEach((c) =>
      items.push({
        id: c.id,
        kind: 'Case',
        title: c.incidentType,
        clientName: c.clientName,
        reason: 'High-severity case open',
        urgency: 'high',
        link: `/cases/${c.id}`,
      }),
    );
  // Stable sort keeps the order above within each urgency.
  return items
    .sort((a, b) => Number(b.urgency === 'critical') - Number(a.urgency === 'critical'))
    .slice(0, QUEUE_LIMIT);
}

export const activeIncidents = (cases: readonly Case[], limit = 7): Case[] =>
  cases
    .filter((c) => c.status !== 'Closed')
    .sort(compareByRisk)
    .slice(0, limit);

export const recentAlerts = (alerts: readonly Alert[], limit = 5): Alert[] =>
  [...alerts].sort((a, b) => ms(b.receivedAt) - ms(a.receivedAt)).slice(0, limit);

export interface PendingDocument extends KiiDocument {
  clientName: string;
  days: number;
}

export function pendingDocuments(
  documents: readonly KiiDocument[],
  clients: readonly Client[],
  now: DateLike = Date.now(),
  limit = 5,
): PendingDocument[] {
  return documents
    .filter((d) => d.status === 'Requested')
    .map((d) => ({
      ...d,
      clientName: clients.find((c) => c.id === d.clientId)?.name ?? '—',
      days: d.requestedAt ? Math.floor((ms(now) - ms(d.requestedAt)) / DAY_MS) : 0,
    }))
    .sort((a, b) => b.days - a.days)
    .slice(0, limit);
}

/** Contracts inside their renewal window (90 days by default). */
export const renewalsDue = (clients: readonly Client[], now: DateLike = Date.now(), limit = 5) =>
  clients
    .map((c) => ({ c, r: clientRenewal(c, now) }))
    .filter((x): x is { c: Client; r: RenewalInfo } => x.r !== null && x.r.windowOpen && x.c.status !== 'Dormant')
    .sort((a, b) => a.r.daysLeft - b.r.daysLeft)
    .slice(0, limit);

export interface CheckIn {
  id: string;
  clientId: string;
  name: string;
  /** What is due: the cadence, "Annual review", a date label or an outreach title. */
  what: string;
  how: string;
  daysUntil: number;
}

/**
 * Check-ins and dates: cadence touchpoints due within 7 days, annual reviews within 30,
 * birthdays and important dates within 14, and outreach sends within 7.
 */
export function checkInsAndDates(clients: readonly Client[], now: DateLike = Date.now(), limit = 8): CheckIn[] {
  const cadence: CheckIn[] = clients
    .filter((c) => c.status === 'Active' && c.lastContactDate)
    .map((c) => ({ c, d: nextCheckInDays(c, now) ?? Infinity }))
    .filter((x) => x.d <= 7)
    .map(({ c, d }) => ({
      id: c.id,
      clientId: c.id,
      name: c.name,
      what: c.cadence,
      how: c.preferredContact,
      daysUntil: d,
    }));
  const reviews: CheckIn[] = clients
    .filter((c) => c.status === 'Active')
    .map((c) => ({
      id: `review-${c.id}`,
      clientId: c.id,
      name: c.name,
      what: 'Annual review',
      how: 'In person or virtual',
      daysUntil: annualReviewInfo(c, now).daysUntil,
    }))
    .filter((c) => c.daysUntil <= 30);
  const dates: CheckIn[] = upcomingDates(clients, undefined, now).map((u) => ({
    id: u.key,
    clientId: u.client.id,
    name: u.client.name,
    what: u.label,
    how: 'Card or e-greeting',
    daysUntil: u.daysUntil,
  }));
  const outreach: CheckIn[] = clients.flatMap((c) =>
    (c.outreach ?? []).flatMap((p) => {
      const nx = nextOutreach(p, c.contract?.endDate, now);
      return nx.daysUntil !== null && nx.daysUntil <= 7
        ? [{ id: `${p.id}-next`, clientId: c.id, name: c.name, what: p.title, how: p.channel, daysUntil: nx.daysUntil }]
        : [];
    }),
  );
  return [...cadence, ...reviews, ...dates, ...outreach].sort((a, b) => a.daysUntil - b.daysUntil).slice(0, limit);
}
