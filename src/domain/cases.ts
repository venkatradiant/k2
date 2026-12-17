// Case rules: SLA risk, ordering, views, the benchmark flag, and the
// state transitions a case goes through (open, complete step, convert).
import type {
  AlertType,
  Case,
  CaseStatus,
  ConversionSource,
  IncidentType,
  Journey,
  KiiDocument,
  Severity,
  SlaRisk,
  TimelineEvent,
} from '@/types/domain';
import { BENCHMARK_HOURS, JOURNEY_LABEL, REQUIRED_DOCS, benchmarkState, stepsFor } from './journeys';
import { HOUR_MS, type DateLike, ms } from './time';

/** One rule everywhere: at risk = due within 24 hours, approaching = within 48 hours. */
export const SLA_RISK_HOURS = 24;
export const SLA_WARNING_HOURS = 48;

export function slaRiskFor(deadline: DateLike | undefined, status: CaseStatus, now: DateLike = Date.now()): SlaRisk {
  if (deadline === undefined || status === 'Closed') return 'safe';
  const hoursLeft = (ms(deadline) - ms(now)) / HOUR_MS;
  if (hoursLeft <= SLA_RISK_HOURS) return 'risk';
  if (hoursLeft <= SLA_WARNING_HOURS) return 'warning';
  return 'safe';
}

/** Recompute SLA risk from the deadline at read time; cases without a deadline keep their recorded risk. */
export const withLiveSla = (c: Case, now: DateLike = Date.now()): Case =>
  c.slaDeadline ? { ...c, slaRisk: slaRiskFor(c.slaDeadline, c.status, now) } : c;

/** Response SLA when a case opens: 24 hours for High severity, 72 hours otherwise. */
export const slaHoursFor = (severity: Severity): number => (severity === 'High' ? 24 : 72);

export const isOpen = (c: Pick<Case, 'status'>): boolean => c.status !== 'Closed';

/** An open Identity Theft case that has used more than the 200-hour benchmark. */
export const isBreached = (c: Pick<Case, 'status' | 'journey' | 'hoursUsed'>): boolean =>
  c.status !== 'Closed' && c.journey === 'Identity Theft' && benchmarkState(c.hoursUsed ?? 0) === 'Breached';

const RISK_RANK: Record<SlaRisk, number> = { risk: 0, warning: 1, safe: 2 };
const SEVERITY_RANK: Record<Severity, number> = { High: 0, Medium: 1, Low: 2 };
const deadlineMs = (c: Pick<Case, 'slaDeadline'>) => (c.slaDeadline ? ms(c.slaDeadline) : Infinity);

/** Most at risk first: SLA risk, nearest deadline, severity, most recently updated. */
export function compareByRisk(a: Case, b: Case): number {
  return (
    RISK_RANK[a.slaRisk] - RISK_RANK[b.slaRisk] ||
    deadlineMs(a) - deadlineMs(b) ||
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
    ms(b.updatedAt) - ms(a.updatedAt)
  );
}

export type CaseView = 'active' | 'waiting' | 'closed' | 'all';
export const CASE_VIEWS: readonly { id: CaseView; label: string; match: (c: Pick<Case, 'status'>) => boolean }[] = [
  { id: 'active', label: 'Active', match: (c) => c.status === 'Open' || c.status === 'Monitoring' },
  { id: 'waiting', label: 'Waiting', match: (c) => c.status.startsWith('Waiting') },
  { id: 'closed', label: 'Closed', match: (c) => c.status === 'Closed' },
  { id: 'all', label: 'All', match: () => true },
];

export interface CaseFilters {
  view: CaseView;
  query: string;
  severity: Severity | 'all';
  journey: Journey | 'all';
  slaOnly: boolean;
}

export function filterCases(cases: readonly Case[], f: CaseFilters): Case[] {
  const q = f.query.trim().toLowerCase();
  const view = CASE_VIEWS.find((v) => v.id === f.view) ?? CASE_VIEWS[0];
  return cases
    .filter((c) => view?.match(c) ?? true)
    .filter((c) => (f.slaOnly ? c.slaRisk !== 'safe' && c.status !== 'Closed' : true))
    .filter((c) => f.severity === 'all' || c.severity === f.severity)
    .filter((c) => f.journey === 'all' || c.journey === f.journey)
    .filter(
      (c) => !q || [c.clientName, c.incidentType, c.owner, c.summary ?? ''].some((s) => s.toLowerCase().includes(q)),
    )
    .sort(compareByRisk);
}

/** A new case starts on Pre-Victim for dark-web exposure, Identity Theft otherwise, unless a journey is given. */
export const defaultJourneyFor = (incident: IncidentType): Journey =>
  incident === 'Dark Web Exposure' ? 'Pre-Victim' : 'Identity Theft';

export function incidentForAlertType(type: AlertType): IncidentType {
  switch (type) {
    case 'Financial':
      return 'Financial Fraud';
    case 'Dark Web':
      return 'Dark Web Exposure';
    case 'Medical':
      return 'Medical Breach';
    case 'Identity':
      return 'Identity Theft';
    case 'Other':
      return 'Cyber Incident';
  }
}

export interface Actor {
  id: string;
  name: string;
}
export type IdFactory = (prefix: string) => string;

export interface NewCaseInput {
  clientId: string;
  clientName: string;
  incidentType: IncidentType;
  severity: Severity;
  status: CaseStatus;
  owner: string;
  summary?: string;
  journey?: Journey;
}

/** A new case at Step 1 of its journey, plus the documents that journey requires. */
export function openCase(
  input: NewCaseInput,
  ctx: { now: Date; actor: Actor; newId: IdFactory },
): { case: Case; documents: KiiDocument[] } {
  const id = ctx.newId('case');
  const journey = input.journey ?? defaultJourneyFor(input.incidentType);
  const documents: KiiDocument[] = REQUIRED_DOCS[journey].map((d) => ({
    id: ctx.newId('doc'),
    clientId: input.clientId,
    caseId: id,
    type: d.type,
    status: 'Requested',
    name: d.name,
    requestedAt: ctx.now,
  }));
  const kase: Case = {
    id,
    journey,
    step: 1,
    ...(journey === 'Identity Theft' ? { hoursUsed: 0 } : {}),
    meetings: [],
    clientId: input.clientId,
    clientName: input.clientName,
    incidentType: input.incidentType,
    status: input.status,
    severity: input.severity,
    slaRisk: input.severity === 'High' ? 'warning' : 'safe',
    slaDeadline: new Date(ctx.now.getTime() + slaHoursFor(input.severity) * HOUR_MS),
    owner: input.owner,
    collaborators: [],
    createdAt: ctx.now,
    updatedAt: ctx.now,
    ...(input.summary ? { summary: input.summary } : {}),
    timeline: [
      {
        id: ctx.newId('t'),
        timestamp: ctx.now,
        type: 'note',
        description: `Case opened on ${JOURNEY_LABEL[journey]}, Step 1`,
        user: ctx.actor.name,
      },
    ],
  };
  return { case: kase, documents };
}

export function timelineEvent(
  type: TimelineEvent['type'],
  description: string,
  ctx: { now: Date; actor: Actor; newId: IdFactory },
): TimelineEvent {
  return { id: ctx.newId('t'), timestamp: ctx.now, type, description, user: ctx.actor.name };
}

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

/** Move a case to the next step of its journey. */
export function completeStep(
  c: Case,
  ctx: { now: Date; actor: Actor; newId: IdFactory },
): { case: Case; from: number; to: number; stepName: string } {
  if (!c.journey) throw new DomainError('NO_JOURNEY', 'This case is not on a journey.');
  if (c.status === 'Closed') throw new DomainError('CASE_CLOSED', 'Closed cases cannot move to another step.');
  const steps = stepsFor(c.journey);
  const from = c.step ?? 1;
  const next = steps[from];
  if (!next) throw new DomainError('LAST_STEP', 'The case is already on its last step.');
  return {
    from,
    to: next.n,
    stepName: next.name,
    case: {
      ...c,
      step: next.n,
      updatedAt: ctx.now,
      timeline: [
        ...c.timeline,
        timelineEvent('status_change', `Step ${from} complete. Now on Step ${next.n}: ${next.name}`, ctx),
      ],
    },
  };
}

/** Pre-Victim cases can be escalated to Identity Theft Remediation while open. */
export const canConvert = (c: Pick<Case, 'journey' | 'status'>): boolean =>
  c.journey === 'Pre-Victim' && c.status !== 'Closed';

/** Convert a Pre-Victim case to Identity Theft Remediation, keeping its history. */
export function convertCase(
  c: Case,
  input: { source: ConversionSource; reason: string },
  existingDocs: readonly KiiDocument[],
  ctx: { now: Date; actor: Actor; newId: IdFactory },
): { case: Case; documents: KiiDocument[] } {
  if (!canConvert(c)) throw new DomainError('NOT_CONVERTIBLE', 'Only open Pre-Victim cases can be converted.');
  const reason = input.reason.trim();
  if (!reason) throw new DomainError('REASON_REQUIRED', 'A reason for the conversion is required.');
  const documents: KiiDocument[] = REQUIRED_DOCS['Identity Theft']
    .filter((d) => !existingDocs.some((p) => p.caseId === c.id && p.type === d.type))
    .map((d) => ({
      id: ctx.newId('doc'),
      clientId: c.clientId,
      caseId: c.id,
      type: d.type,
      status: 'Requested',
      name: d.name,
      requestedAt: ctx.now,
    }));
  return {
    documents,
    case: {
      ...c,
      journey: 'Identity Theft',
      step: 1,
      hoursUsed: 0,
      incidentType: 'Identity Theft',
      status: 'Open',
      severity: 'High',
      slaRisk: 'warning',
      slaDeadline: new Date(ctx.now.getTime() + 24 * HOUR_MS),
      convertedFrom: { source: input.source, reason, date: ctx.now, fromStep: c.step ?? 1 },
      updatedAt: ctx.now,
      timeline: [
        ...c.timeline,
        timelineEvent(
          'status_change',
          `Converted from Pre-Victim Onboarding to Identity Theft Remediation. Source: ${input.source}. Reason: ${reason}`,
          ctx,
        ),
      ],
    },
  };
}

export const benchmarkLabel = (hoursUsed: number): string => `${hoursUsed} of ${BENCHMARK_HOURS} h`;
