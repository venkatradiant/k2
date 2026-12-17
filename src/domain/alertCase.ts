import type { Alert, Case, Client } from '@/types/domain';
import { DomainError, incidentForAlertType, type Actor, type IdFactory } from './cases';

/**
 * Open an Identity Theft case from an alert that is linked to a client.
 * Kept exactly as the prototype did it: no SLA deadline and no documents
 * requested (unlike a case opened from the New case form).
 */
export function openCaseFromAlert(
  alert: Alert,
  client: Client | undefined,
  ctx: { now: Date; actor: Actor; newId: IdFactory },
): Case {
  if (!alert.clientId || !client) throw new DomainError('ALERT_NOT_LINKED', 'Link this alert to a client first.');
  if (alert.caseId) throw new DomainError('ALERT_HAS_CASE', 'This alert already has a case.');
  return {
    id: ctx.newId('case'),
    clientId: client.id,
    clientName: client.name,
    incidentType: incidentForAlertType(alert.type),
    status: 'Open',
    journey: 'Identity Theft',
    step: 1,
    hoursUsed: 0,
    meetings: [],
    severity: alert.severity,
    slaRisk: 'safe',
    owner: ctx.actor.name,
    collaborators: [],
    createdAt: ctx.now,
    updatedAt: ctx.now,
    summary: alert.description,
    timeline: [
      {
        id: ctx.newId('t'),
        timestamp: ctx.now,
        type: 'note',
        description: 'Case created from alert',
        user: ctx.actor.name,
      },
    ],
  };
}
