import { describe, expect, it } from 'vitest';
import { NOW, daysFromNow, hoursFromNow, makeCase, sequentialIds } from '@/test/factories';
import type { KiiDocument } from '@/types/domain';
import {
  DomainError,
  canConvert,
  compareByRisk,
  completeStep,
  convertCase,
  defaultJourneyFor,
  filterCases,
  incidentForAlertType,
  isBreached,
  openCase,
  slaHoursFor,
  slaRiskFor,
  withLiveSla,
} from './cases';

const ctx = { now: NOW, actor: { id: 'user-1', name: 'Kate Kortsch' }, newId: sequentialIds };

describe('SLA risk', () => {
  it.each([
    [1, 'risk'],
    [24, 'risk'],
    [24.1, 'warning'],
    [48, 'warning'],
    [48.1, 'safe'],
    [-5, 'risk'],
  ] as const)('%s hours left → %s', (hours, expected) => {
    expect(slaRiskFor(hoursFromNow(hours), 'Open', NOW)).toBe(expected);
  });

  it('is safe without a deadline or once closed', () => {
    expect(slaRiskFor(undefined, 'Open', NOW)).toBe('safe');
    expect(slaRiskFor(hoursFromNow(1), 'Closed', NOW)).toBe('safe');
  });

  it('recomputes from the deadline but keeps a recorded risk when there is none', () => {
    expect(withLiveSla(makeCase({ slaRisk: 'safe', slaDeadline: hoursFromNow(3) }), NOW).slaRisk).toBe('risk');
    expect(withLiveSla(makeCase({ slaRisk: 'warning' }), NOW).slaRisk).toBe('warning');
  });

  it('gives High severity 24 hours and everything else 72', () => {
    expect(slaHoursFor('High')).toBe(24);
    expect(slaHoursFor('Medium')).toBe(72);
    expect(slaHoursFor('Low')).toBe(72);
  });
});

describe('ordering and filtering', () => {
  const cases = [
    makeCase({ id: 'a', slaRisk: 'safe', severity: 'High' }),
    makeCase({ id: 'b', slaRisk: 'risk', slaDeadline: hoursFromNow(10) }),
    makeCase({ id: 'c', slaRisk: 'risk', slaDeadline: hoursFromNow(2) }),
    makeCase({ id: 'd', slaRisk: 'warning', status: 'Waiting on Client', clientName: 'Zed Person' }),
    makeCase({ id: 'e', status: 'Closed', severity: 'Low', journey: 'Pre-Victim' }),
    makeCase({ id: 'f', slaRisk: 'safe', severity: 'Low', updatedAt: daysFromNow(0) }),
    makeCase({ id: 'g', slaRisk: 'safe', severity: 'Low', updatedAt: daysFromNow(-5) }),
  ];

  it('sorts by SLA risk, then deadline, then severity, then most recently updated', () => {
    expect([...cases].sort(compareByRisk).map((c) => c.id)).toEqual(['c', 'b', 'd', 'a', 'f', 'e', 'g']);
  });

  it('applies views, search, severity, journey and the SLA-only filter', () => {
    const base = { view: 'all', query: '', severity: 'all', journey: 'all', slaOnly: false } as const;
    expect(filterCases(cases, { ...base, view: 'active' }).map((c) => c.id)).not.toContain('d');
    expect(filterCases(cases, { ...base, view: 'waiting' }).map((c) => c.id)).toEqual(['d']);
    expect(filterCases(cases, { ...base, view: 'closed' }).map((c) => c.id)).toEqual(['e']);
    expect(filterCases(cases, { ...base, query: 'zed' }).map((c) => c.id)).toEqual(['d']);
    expect(filterCases(cases, { ...base, severity: 'High' }).map((c) => c.id)).toEqual(['a']);
    expect(filterCases(cases, { ...base, journey: 'Pre-Victim' }).map((c) => c.id)).toEqual(['e']);
    expect(filterCases(cases, { ...base, slaOnly: true }).map((c) => c.id)).toEqual(['c', 'b', 'd']);
  });
});

describe('benchmark', () => {
  it('flags only open Identity Theft cases over 200 hours', () => {
    expect(isBreached(makeCase({ journey: 'Identity Theft', hoursUsed: 201 }))).toBe(true);
    expect(isBreached(makeCase({ journey: 'Identity Theft', hoursUsed: 200 }))).toBe(false);
    expect(isBreached(makeCase({ journey: 'Identity Theft', hoursUsed: 300, status: 'Closed' }))).toBe(false);
    expect(isBreached(makeCase({ journey: 'Pre-Victim', hoursUsed: 300 }))).toBe(false);
  });
});

describe('opening a case', () => {
  it('starts on Step 1, requests the journey documents and sets the SLA', () => {
    const { case: c, documents } = openCase(
      {
        clientId: 'client-1',
        clientName: 'Margaret',
        incidentType: 'Financial Fraud',
        severity: 'High',
        status: 'Open',
        owner: 'Kate Kortsch',
      },
      ctx,
    );
    expect(c).toMatchObject({ journey: 'Identity Theft', step: 1, hoursUsed: 0, slaRisk: 'warning', meetings: [] });
    expect(c.slaDeadline?.getTime()).toBe(hoursFromNow(24).getTime());
    expect(c.timeline[0]?.description).toBe('Case opened on Identity Theft Remediation, Step 1');
    expect(documents.map((d) => d.type)).toEqual(['LPOA', 'Police Report', 'FTC Report', 'IC3 Report']);
    expect(documents.every((d) => d.caseId === c.id && d.status === 'Requested')).toBe(true);
  });

  it('defaults dark-web exposure to Pre-Victim (no hours) and honours an explicit journey', () => {
    expect(defaultJourneyFor('Dark Web Exposure')).toBe('Pre-Victim');
    const { case: c, documents } = openCase(
      {
        clientId: 'c',
        clientName: 'x',
        incidentType: 'Dark Web Exposure',
        severity: 'Low',
        status: 'Open',
        owner: 'K',
        summary: 'note',
      },
      ctx,
    );
    expect(c.journey).toBe('Pre-Victim');
    expect(c.hoursUsed).toBeUndefined();
    expect(c.slaRisk).toBe('safe');
    expect(c.summary).toBe('note');
    expect(documents.map((d) => d.type)).toEqual(['Engagement Agreement', 'Intake Form']);
    const explicit = openCase(
      {
        clientId: 'c',
        clientName: 'x',
        incidentType: 'Dark Web Exposure',
        severity: 'Low',
        status: 'Open',
        owner: 'K',
        journey: 'Identity Theft',
      },
      ctx,
    );
    expect(explicit.case.journey).toBe('Identity Theft');
  });

  it('maps alert types to incident types', () => {
    expect(incidentForAlertType('Financial')).toBe('Financial Fraud');
    expect(incidentForAlertType('Dark Web')).toBe('Dark Web Exposure');
    expect(incidentForAlertType('Medical')).toBe('Medical Breach');
    expect(incidentForAlertType('Identity')).toBe('Identity Theft');
    expect(incidentForAlertType('Other')).toBe('Cyber Incident');
  });
});

describe('completing a step', () => {
  it('moves to the next step and records it', () => {
    const result = completeStep(makeCase({ journey: 'Pre-Victim', step: 2 }), ctx);
    expect(result).toMatchObject({ from: 2, to: 3, stepName: 'Program Activation' });
    expect(result.case.timeline.at(-1)?.description).toBe('Step 2 complete. Now on Step 3: Program Activation');
  });

  it('refuses on the last step, on closed cases and without a journey', () => {
    expect(() => completeStep(makeCase({ journey: 'Pre-Victim', step: 5 }), ctx)).toThrow(DomainError);
    expect(() => completeStep(makeCase({ journey: 'Identity Theft', step: 3, status: 'Closed' }), ctx)).toThrow(
      /Closed/,
    );
    expect(() => completeStep(makeCase(), ctx)).toThrow(/not on a journey/);
  });
});

describe('converting a case', () => {
  const pv = makeCase({
    id: 'case-w',
    journey: 'Pre-Victim',
    step: 3,
    severity: 'Low',
    status: 'Monitoring',
    incidentType: 'No incident',
  });

  it('moves to Identity Theft Step 1, keeps history and requests only missing documents', () => {
    const existing: KiiDocument[] = [
      { id: 'd1', clientId: 'client-x', caseId: 'case-w', type: 'LPOA', status: 'Verified', name: 'LPOA' },
    ];
    const { case: c, documents } = convertCase(
      pv,
      { source: 'Vendor alert', reason: '  New account  ' },
      existing,
      ctx,
    );
    expect(c).toMatchObject({
      journey: 'Identity Theft',
      step: 1,
      hoursUsed: 0,
      severity: 'High',
      status: 'Open',
      incidentType: 'Identity Theft',
      slaRisk: 'warning',
    });
    expect(c.convertedFrom).toEqual({ source: 'Vendor alert', reason: 'New account', date: NOW, fromStep: 3 });
    expect(c.timeline.at(-1)?.description).toContain('Reason: New account');
    expect(documents.map((d) => d.type)).toEqual(['Police Report', 'FTC Report', 'IC3 Report']);
  });

  it('only converts open Pre-Victim cases with a reason', () => {
    expect(canConvert(pv)).toBe(true);
    expect(canConvert({ ...pv, status: 'Closed' })).toBe(false);
    expect(() =>
      convertCase({ ...pv, journey: 'Identity Theft' }, { source: 'Manual entry', reason: 'x' }, [], ctx),
    ).toThrow(/Pre-Victim/);
    expect(() => convertCase(pv, { source: 'Manual entry', reason: '   ' }, [], ctx)).toThrow(/reason/);
  });
});
