// AI insights for the Control Center. The risk insight is worked out from the
// cases, so it always names the case with the nearest deadline and any case
// over the 200-hour benchmark. The other two are fixed samples.
import type { Case, Insight } from '@/types/domain';
import { BENCHMARK_HOURS } from './journeys';
import { type DateLike, ms, toDate } from './time';
import { timeUntil } from '@/utils/format';

const SAMPLE_INSIGHTS: readonly Omit<Insight, 'createdAt'>[] = [
  {
    id: 'pred-2',
    type: 'action',
    title: 'Recommended: Link Alert #3 to Daniel Okafor',
    description: "New dark web alert matches Daniel Okafor's monitored data.",
    reasoning:
      'Based on: (1) Email domain matches Daniel Okafor profile, (2) Similar alert pattern to previous incident, (3) 94% confidence match on PII data.',
    confidence: 'high',
    suggestedAction: 'Review alert details and link to existing client',
    relatedEntityId: 'alert-3',
    relatedEntityType: 'alert',
  },
  {
    id: 'pred-3',
    type: 'insight',
    title: 'Pattern Detected: Credential Stuffing Wave',
    description: '3 clients received login attempt alerts within 6 hours.',
    reasoning:
      'Based on: (1) Temporal clustering of alerts, (2) Similar attack signatures, (3) Matches known credential stuffing campaign indicators.',
    confidence: 'medium',
    suggestedAction: 'Consider proactive outreach to other high-risk clients',
  },
];

const overBenchmark = (c: Case) => c.journey === 'Identity Theft' && (c.hoursUsed ?? 0) > BENCHMARK_HOURS;

export function riskInsights(cases: readonly Case[], now: DateLike = Date.now()): Insight[] {
  const open = cases.filter((c) => c.status !== 'Closed');
  const soonest = open.filter((c) => c.slaDeadline).sort((a, b) => ms(a.slaDeadline ?? 0) - ms(b.slaDeadline ?? 0))[0];
  const targets = [...new Set([soonest, ...open.filter(overBenchmark)].filter((c): c is Case => c !== undefined))];
  return targets.map((c) => {
    const due = c.slaDeadline ? timeUntil(c.slaDeadline, now).label : null;
    const isSoonest = c.id === soonest?.id && due !== null;
    const facts = [
      isSoonest && `response SLA is due ${due}, the nearest deadline of all open cases`,
      overBenchmark(c) && `${c.hoursUsed ?? 0} of ${BENCHMARK_HOURS} benchmark hours used`,
      `severity is ${c.severity}`,
    ].filter((f): f is string => typeof f === 'string');
    return {
      id: `pred-risk-${c.id}`,
      type: 'risk',
      title: overBenchmark(c)
        ? `${c.clientName}: over the ${BENCHMARK_HOURS}-hour benchmark${isSoonest ? `, SLA due ${due}` : ''}`
        : `SLA risk: ${c.clientName}, due ${due ?? 'soon'}`,
      description: `${c.incidentType} case needs attention first.`,
      reasoning: `Based on: ${facts.map((f, i) => `(${i + 1}) ${f}`).join(', ')}.`,
      confidence: 'high',
      suggestedAction: 'Open the case and review it today',
      relatedEntityId: c.id,
      relatedEntityType: 'case',
      createdAt: toDate(now),
    };
  });
}

export const buildInsights = (cases: readonly Case[], now: DateLike = Date.now()): Insight[] => [
  ...riskInsights(cases, now),
  ...SAMPLE_INSIGHTS.map((i) => ({ ...i, createdAt: toDate(now) })),
];

export function insightLink(i: Pick<Insight, 'relatedEntityId' | 'relatedEntityType'>): string | undefined {
  if (!i.relatedEntityId || !i.relatedEntityType) return undefined;
  switch (i.relatedEntityType) {
    case 'case':
      return `/cases/${i.relatedEntityId}`;
    case 'alert':
      return `/alerts?open=${i.relatedEntityId}`;
    case 'task':
      return '/tasks';
    case 'client':
      return `/clients?focus=${i.relatedEntityId}`;
  }
}
