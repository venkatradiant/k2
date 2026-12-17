// Small builders for domain tests. Only the fields a test cares about need to be given.
import type { Alert, Case, Client, Task } from '@/types/domain';

export const NOW = new Date('2026-10-30T12:00:00');
export const hoursFromNow = (h: number, now = NOW) => new Date(now.getTime() + h * 3_600_000);
export const daysFromNow = (d: number, now = NOW) => new Date(now.getTime() + d * 86_400_000);

export const makeCase = (over: Partial<Case> = {}): Case => ({
  id: 'case-x',
  clientId: 'client-x',
  clientName: 'Test Client',
  incidentType: 'Identity Theft',
  status: 'Open',
  severity: 'Medium',
  slaRisk: 'safe',
  owner: 'Kate Kortsch',
  collaborators: [],
  createdAt: daysFromNow(-10),
  updatedAt: daysFromNow(-1),
  timeline: [],
  ...over,
});

export const makeClient = (over: Partial<Client> = {}): Client => ({
  id: 'client-x',
  name: 'Test Client',
  tier: 'Ultra-HNW',
  sensitivityLevel: 'High',
  status: 'Active',
  preferredContact: 'Phone',
  cadence: 'Monthly',
  createdAt: daysFromNow(-400),
  ...over,
});

export const makeTask = (over: Partial<Task> = {}): Task => ({
  id: 'task-x',
  title: 'Do the thing',
  priority: 'Medium',
  status: 'Todo',
  owner: 'Kate Kortsch',
  createdAt: daysFromNow(-2),
  aging: 2,
  ...over,
});

export const makeAlert = (over: Partial<Alert> = {}): Alert => ({
  id: 'alert-x',
  receivedAt: hoursFromNow(-2),
  source: 'Equifax',
  type: 'Identity',
  severity: 'Medium',
  confidence: 'High',
  status: 'New',
  title: 'Something happened',
  description: 'Details',
  ...over,
});

let n = 0;
export const sequentialIds = (prefix: string) => `${prefix}-${++n}`;
