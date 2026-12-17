// The two client journeys. Step names and owners are KII's own terms
// (confirmed by Kate on 18 Sep for the 10 steps).
import type { Case, DocumentType, Journey, Region, ServiceTier } from '@/types/domain';

export interface JourneyStep {
  n: number;
  name: string;
  owner: string;
}

export const PRE_VICTIM_STEPS: readonly JourneyStep[] = [
  { n: 1, name: 'Introductory Meeting', owner: 'Advisor' },
  { n: 2, name: 'Engagement Meeting', owner: 'Cyber Expert' },
  { n: 3, name: 'Program Activation', owner: 'Cyber Expert / Client Specialist' },
  { n: 4, name: 'Ongoing Alerts', owner: 'System / Client Specialist' },
  { n: 5, name: 'Ongoing Engagement', owner: 'Client Specialist' },
];

export const IDENTITY_THEFT_STEPS: readonly JourneyStep[] = [
  { n: 1, name: 'Introductory Meeting', owner: 'Advisor' },
  { n: 2, name: 'Initial Engagement Meeting', owner: 'Cyber Expert' },
  { n: 3, name: 'Initial Fact Gathering', owner: 'Client Specialist' },
  { n: 4, name: 'Remediation Engagement Meeting', owner: 'KII + Client + Client Specialist' },
  { n: 5, name: 'Recovery Process Begins', owner: 'Client Specialist' },
  { n: 6, name: 'Engagement Meeting', owner: 'Cyber Expert' },
  { n: 7, name: 'Ongoing Updates', owner: 'Client Specialist' },
  { n: 8, name: 'Ongoing Case Review', owner: 'Client Specialist (weekly)' },
  { n: 9, name: 'Final Case Closure', owner: 'Client Specialist / Admin' },
  { n: 10, name: 'Ongoing Engagement', owner: 'Cyber Expert (monthly)' },
];

export const JOURNEY_LABEL: Record<Journey, string> = {
  'Pre-Victim': 'Pre-Victim Onboarding',
  'Identity Theft': 'Identity Theft Remediation',
};

export const stepsFor = (journey: Journey): readonly JourneyStep[] =>
  journey === 'Identity Theft' ? IDENTITY_THEFT_STEPS : PRE_VICTIM_STEPS;

export const currentStep = (c: Pick<Case, 'journey' | 'step'>): JourneyStep | undefined =>
  c.journey ? stepsFor(c.journey).find((s) => s.n === (c.step ?? 1)) : undefined;

/** Documents requested automatically when a case starts on a journey. */
export const REQUIRED_DOCS: Record<Journey, readonly { type: DocumentType; name: string }[]> = {
  'Pre-Victim': [
    { type: 'Engagement Agreement', name: 'Engagement agreement' },
    { type: 'Intake Form', name: 'KYC / intake form' },
  ],
  'Identity Theft': [
    { type: 'LPOA', name: 'Limited Power of Attorney (LPOA)' },
    { type: 'Police Report', name: 'Police report' },
    { type: 'FTC Report', name: 'FTC identity theft report' },
    { type: 'IC3 Report', name: 'IC3 report' },
  ],
};

/** The 200-hour recovery benchmark (PRD §1). How hours are counted is still to be confirmed by KII. */
export const BENCHMARK_HOURS = 200;
/** Placeholder threshold, not a confirmed KII rule. */
export const BENCHMARK_AT_RISK_RATIO = 0.8;

export type BenchmarkState = 'On track' | 'At risk' | 'Breached';

export function benchmarkState(hoursUsed: number): BenchmarkState {
  if (hoursUsed > BENCHMARK_HOURS) return 'Breached';
  if (hoursUsed >= BENCHMARK_HOURS * BENCHMARK_AT_RISK_RATIO) return 'At risk';
  return 'On track';
}

export const SERVICE_TIER_LABELS: Record<ServiceTier, string> = {
  'Tier I': 'Personal Cyber Security & Remediation',
  'Tier II': 'Technical Engagement',
  'Tier III': 'Enterprise Engagement',
};

export function residencyNote(region?: Region): string {
  if (region === 'European Union')
    return 'EU clients are stored in an EU-hosted region per GDPR data residency requirements.';
  if (region === 'Canada') return 'Consent and breach notification tracked per PIPEDA.';
  return 'Stored in the US primary region.';
}

/** Roles a specialist can log work for. */
export const STEP_OWNER_ROLES = ['Advisor', 'Cyber Expert'] as const;
