// Rules computed over the whole workspace, checked against the real sample data
// at a fixed clock so the numbers match what the prototype showed.
import { describe, expect, it } from 'vitest';
import { buildSeed } from '@/data/fixtures';
import * as s from '@/data/schemas/entities';
import { NOW, makeCase, makeClient, sequentialIds } from '@/test/factories';
import { openCaseFromAlert } from './alertCase';
import { computeAnalytics, percentOf } from './analytics';
import { cannedReply, defaultReply, queryAuditDetails } from './assistant';
import { withLiveSla } from './cases';
import {
  activeIncidents,
  attentionQueue,
  checkInsAndDates,
  controlCenterMetrics,
  pendingDocuments,
  recentAlerts,
  renewalsDue,
  todaySummary,
} from './controlCenter';
import { createId } from './ids';
import { buildInsights, insightLink, riskInsights } from './insights';
import { BENCHMARK_HOURS, benchmarkState, currentStep, residencyNote, stepsFor } from './journeys';

const seed = buildSeed(NOW);
const workspace = { ...seed, cases: seed.cases.map((c) => withLiveSla(c, NOW)) };

describe('sample data', () => {
  it('has the prototype volumes and passes every contract', () => {
    expect(seed.clients).toHaveLength(14);
    expect(seed.cases).toHaveLength(12);
    expect(seed.alerts).toHaveLength(22);
    expect(seed.tasks).toHaveLength(43);
    expect(seed.documents).toHaveLength(13);
    expect(seed.templates).toHaveLength(10);
    for (const c of seed.clients) s.clientSchema.parse(c);
    for (const c of seed.cases) s.caseSchema.parse(c);
    for (const a of seed.alerts) s.alertSchema.parse(a);
    for (const t of seed.tasks) s.taskSchema.parse(t);
    for (const n of seed.notifications) s.notificationSchema.parse(n);
  });

  it('is built fresh each time', () => {
    const again = buildSeed(NOW);
    expect(again).toEqual(seed);
    expect(again.clients).not.toBe(seed.clients);
  });

  it('runs every case through Kate', () => {
    expect(new Set(seed.cases.map((c) => c.owner))).toEqual(new Set(['Kate Kortsch']));
  });
});

describe('Control Center', () => {
  it('computes the headline metrics', () => {
    const m = controlCenterMetrics(workspace, NOW);
    expect(m).toMatchObject({
      openCases: 10,
      highSeverity: 5,
      untriaged: 5,
      staleAlerts: 4,
      breached: 1,
      overdue: 5,
      slaRisk: 4,
    });
    expect(todaySummary(m)).toBe(
      'Today: 4 cases at SLA risk · 1 case over 200 hours · 5 overdue tasks · 5 alerts to triage.',
    );
    expect(todaySummary({ ...m, slaRisk: 0, breached: 0, overdue: 0, untriaged: 0 })).toBeNull();
  });

  it('builds the Needs attention queue, critical first, capped at 12', () => {
    const q = attentionQueue(workspace, NOW);
    expect(q).toHaveLength(12);
    expect(q[0]).toMatchObject({
      title: `${BENCHMARK_HOURS}-hour benchmark breached`,
      clientName: 'Elena Reyes',
      urgency: 'critical',
    });
    expect(q.slice(1, 5).map((i) => i.clientName)).toEqual([
      'Elena Reyes',
      'Jonathan Hale',
      'Marcus Lindqvist',
      'Margaret Ellison',
    ]);
    const firstHigh = q.findIndex((i) => i.urgency === 'high');
    expect(q.slice(firstHigh).every((i) => i.urgency === 'high')).toBe(true);
    expect(q.map((i) => i.kind)).toEqual(
      expect.arrayContaining(['Renewal', 'Touchpoint', 'Annual review', 'Task', 'Alert']),
    );
  });

  it('lists active incidents, recent alerts, waiting documents, check-ins and renewals', () => {
    expect(
      activeIncidents(workspace.cases)
        .map((c) => c.clientName)
        .slice(0, 4),
    ).toEqual(['Elena Reyes', 'Jonathan Hale', 'Marcus Lindqvist', 'Margaret Ellison']);
    expect(recentAlerts(seed.alerts)[0]?.title).toBe('PII listing on dark web marketplace');
    const docs = pendingDocuments(seed.documents, seed.clients, NOW);
    expect(docs[0]).toMatchObject({ type: 'IC3 Report', clientName: 'Elena Reyes', days: 30 });
    const checkIns = checkInsAndDates(seed.clients, NOW);
    expect(checkIns).toHaveLength(8);
    expect(checkIns[0]).toMatchObject({ name: 'Hannah Goldberg', daysUntil: -7 });
    expect(renewalsDue(seed.clients, NOW).map(({ c, r }) => [c.householdName, r.daysLeft])).toEqual([
      ['Hale household', 20],
      ['Ellison household', 45],
      ['Whitfield household', 60],
      ['Raman household', 75],
      ['Dubois household', 88],
    ]);
  });
});

describe('analytics', () => {
  it('aggregates caseload, engagement and workload', () => {
    const a = computeAnalytics(workspace, NOW);
    expect(a).toMatchObject({
      openCases: 10,
      totalCases: 12,
      breached: 1,
      untriaged: 5,
      totalAlerts: 22,
      touchpointGaps: 1,
      renewalsDue: 5,
    });
    expect(a.recovery.map((r) => [r.case.clientName, r.hours, r.state])[0]).toEqual(['Elena Reyes', 236, 'Breached']);
    expect(a.byJourney.map((r) => r.value)).toEqual([5, 5]);
    expect(a.byStatus.reduce((n, r) => n + r.value, 0)).toBe(12);
    expect(percentOf(5, a.byJourney)).toBe(50);
    expect(percentOf(1, [{ label: 'x', value: 0 }])).toBe(0);
  });
});

describe('insights', () => {
  it('names the nearest deadline and every case over the benchmark', () => {
    const insights = riskInsights(workspace.cases, NOW);
    expect(insights).toHaveLength(1);
    expect(insights[0]?.title).toBe('Elena Reyes: over the 200-hour benchmark, SLA due in 6h');
    expect(insights[0]?.reasoning).toMatch(/\(1\) response SLA is due in 6h.*\(2\) 236 of 200 benchmark hours used/);
    expect(buildInsights(workspace.cases, NOW)).toHaveLength(3);
  });

  it('describes a plain SLA risk', () => {
    const [i] = riskInsights(
      [makeCase({ slaDeadline: new Date(NOW.getTime() + 3 * 3_600_000), clientName: 'X' })],
      NOW,
    );
    expect(i?.title).toBe('SLA risk: X, due in 3h');
  });

  it('links each insight to its record', () => {
    expect(insightLink({ relatedEntityId: 'c1', relatedEntityType: 'case' })).toBe('/cases/c1');
    expect(insightLink({ relatedEntityId: 'a1', relatedEntityType: 'alert' })).toBe('/alerts?open=a1');
    expect(insightLink({ relatedEntityId: 'k', relatedEntityType: 'client' })).toBe('/clients?focus=k');
    expect(insightLink({ relatedEntityId: 't', relatedEntityType: 'task' })).toBe('/tasks');
    expect(insightLink({})).toBeUndefined();
  });
});

describe('assistant', () => {
  const n = { untriaged: 1, overdue: 2, slaRisk: 0 };
  it.each([
    ['Give me a tour', 'open_page'],
    ['Show how an alert becomes a case', 'open_page'],
    ['handoff please', 'open_page'],
    ['draft an update', 'create_draft'],
  ])('answers "%s"', (text, action) => {
    expect(cannedReply(text, n).actions[0]?.type).toBe(action);
  });

  it('falls back to live numbers with correct plurals', () => {
    expect(cannedReply('hello', n)).toEqual({ content: defaultReply(n), actions: [] });
    expect(defaultReply(n)).toContain('**0** cases at SLA risk');
    expect(defaultReply(n)).toContain('**1** alert waiting');
    expect(defaultReply(n)).toContain('**2** overdue tasks');
  });

  it('truncates long queries in the audit log', () => {
    expect(queryAuditDetails('x'.repeat(61))).toBe(`Query: "${'x'.repeat(60)}…"`);
    expect(queryAuditDetails('short')).toBe('Query: "short"');
  });
});

describe('journeys and ids', () => {
  it('describes steps and the benchmark', () => {
    expect(stepsFor('Pre-Victim')).toHaveLength(5);
    expect(stepsFor('Identity Theft')).toHaveLength(10);
    expect(currentStep({ journey: 'Identity Theft', step: 8 })?.name).toBe('Ongoing Case Review');
    expect(currentStep({})).toBeUndefined();
    expect([159, 160, 200, 201].map(benchmarkState)).toEqual(['On track', 'At risk', 'At risk', 'Breached']);
    expect(residencyNote('European Union')).toContain('GDPR');
    expect(residencyNote('Canada')).toContain('PIPEDA');
    expect(residencyNote()).toContain('US');
  });

  it('opens a case from a linked alert only', () => {
    const ctx = { now: NOW, actor: { id: 'u', name: 'Kate' }, newId: sequentialIds };
    const alert = seed.alerts.find((a) => a.id === 'alert-2');
    expect(alert).toBeDefined();
    const k = openCaseFromAlert(
      { ...alert!, caseId: undefined },
      makeClient({ id: 'client-2', name: 'Daniel Okafor' }),
      ctx,
    );
    expect(k).toMatchObject({
      incidentType: 'Financial Fraud',
      journey: 'Identity Theft',
      step: 1,
      slaRisk: 'safe',
      clientName: 'Daniel Okafor',
    });
    expect(k.slaDeadline).toBeUndefined();
    expect(() => openCaseFromAlert({ ...alert!, clientId: undefined }, undefined, ctx)).toThrow(/Link this alert/);
    expect(() => openCaseFromAlert({ ...alert!, caseId: 'case-1' }, makeClient(), ctx)).toThrow(/already has a case/);
  });

  it('creates unique ids', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => createId('t')));
    expect(ids.size).toBe(1000);
  });
});
