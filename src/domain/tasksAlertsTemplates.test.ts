import { describe, expect, it } from 'vitest';
import { NOW, daysFromNow, hoursFromNow, makeAlert, makeCase, makeTask } from '@/test/factories';
import type { Template } from '@/types/domain';
import { canEscalate, countByStatus, EMPTY_ALERT_FILTERS, filterAlerts, isStale, triageSteps } from './alerts';
import { bucketFor, compareTasks, dueDateFromInput, groupTasks, isOverdue, taskViews } from './tasks';
import {
  fillTemplate,
  splitVariables,
  templateForOutcome,
  templateVariables,
  templatesForAlertReply,
  unfilledVariables,
} from './templates';

describe('tasks', () => {
  it('buckets by due date', () => {
    const today = new Date(NOW);
    today.setHours(23, 0, 0, 0);
    expect(bucketFor(makeTask({ status: 'Done', dueDate: daysFromNow(-3) }), NOW)).toBe('Completed');
    expect(bucketFor(makeTask(), NOW)).toBe('No due date');
    expect(bucketFor(makeTask({ dueDate: hoursFromNow(-1) }), NOW)).toBe('Overdue');
    expect(bucketFor(makeTask({ dueDate: today }), NOW)).toBe('Today');
    expect(bucketFor(makeTask({ dueDate: daysFromNow(3) }), NOW)).toBe('This week');
    expect(bucketFor(makeTask({ dueDate: daysFromNow(8) }), NOW)).toBe('Later');
  });

  it('knows what is overdue', () => {
    expect(isOverdue(makeTask({ dueDate: hoursFromNow(-1) }), NOW)).toBe(true);
    expect(isOverdue(makeTask({ dueDate: hoursFromNow(-1), status: 'Done' }), NOW)).toBe(false);
    expect(isOverdue(makeTask(), NOW)).toBe(false);
  });

  it('sorts by priority then due date, and groups by view and search', () => {
    const tasks = [
      makeTask({ id: 'low', priority: 'Low', dueDate: daysFromNow(1) }),
      makeTask({ id: 'urgent-late', priority: 'Urgent', dueDate: daysFromNow(2) }),
      makeTask({ id: 'urgent-soon', priority: 'Urgent', dueDate: daysFromNow(1) }),
      makeTask({ id: 'nodate', priority: 'Urgent' }),
      makeTask({ id: 'other', owner: 'Sarah Chen', title: 'Bureau call', status: 'Blocked' }),
      makeTask({ id: 'done', status: 'Done' }),
    ];
    expect(
      [...tasks]
        .sort(compareTasks)
        .map((t) => t.id)
        .slice(0, 3),
    ).toEqual(['urgent-soon', 'urgent-late', 'nodate']);
    const mine = groupTasks(tasks, { view: 'mine', query: '', currentUserName: 'Kate Kortsch' }, NOW);
    expect(mine.map((g) => g.bucket)).toEqual(['This week', 'No due date']);
    expect(mine.flatMap((g) => g.items.map((t) => t.id))).not.toContain('other');
    expect(
      groupTasks(tasks, { view: 'all', query: 'bureau', currentUserName: 'Kate Kortsch' }, NOW).flatMap((g) =>
        g.items.map((t) => t.id),
      ),
    ).toEqual(['other']);
    expect(groupTasks(tasks, { view: 'done', query: '', currentUserName: 'x' }, NOW)[0]?.bucket).toBe('Completed');
    expect(
      taskViews('Kate Kortsch', NOW)
        .find((v) => v.id === 'blocked')
        ?.match(tasks[4]!),
    ).toBe(true);
  });

  it('turns a date box value into 17:00 local time', () => {
    const d = dueDateFromInput('2026-11-02');
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 10, 2, 17]);
  });
});

describe('alerts', () => {
  it('flags new alerts untouched for over 24 hours', () => {
    expect(isStale(makeAlert({ receivedAt: hoursFromNow(-25) }), NOW)).toBe(true);
    expect(isStale(makeAlert({ receivedAt: hoursFromNow(-23) }), NOW)).toBe(false);
    expect(isStale(makeAlert({ receivedAt: hoursFromNow(-48), status: 'Triaged' }), NOW)).toBe(false);
  });

  it('filters, sorts newest first and counts by status', () => {
    const alerts = [
      makeAlert({ id: 'old', receivedAt: hoursFromNow(-30), type: 'Financial', severity: 'High' }),
      makeAlert({ id: 'new', receivedAt: hoursFromNow(-1), clientName: 'Elena Reyes', status: 'Triaged' }),
      makeAlert({ id: 'dis', status: 'Dismissed', source: 'Manual Entry' }),
    ];
    expect(filterAlerts(alerts, EMPTY_ALERT_FILTERS).map((a) => a.id)).toEqual(['new', 'dis', 'old']);
    expect(filterAlerts(alerts, { ...EMPTY_ALERT_FILTERS, query: 'elena' }).map((a) => a.id)).toEqual(['new']);
    expect(filterAlerts(alerts, { ...EMPTY_ALERT_FILTERS, query: 'manual' }).map((a) => a.id)).toEqual(['dis']);
    expect(
      filterAlerts(alerts, { ...EMPTY_ALERT_FILTERS, type: 'Financial', severity: 'High' }).map((a) => a.id),
    ).toEqual(['old']);
    expect(filterAlerts(alerts, { ...EMPTY_ALERT_FILTERS, status: 'Dismissed' }).map((a) => a.id)).toEqual(['dis']);
    expect(countByStatus(alerts)).toEqual({ all: 3, New: 1, Triaged: 1, Linked: 0, Dismissed: 1 });
  });

  it('can escalate only alerts on an open Pre-Victim case', () => {
    const cases = [makeCase({ id: 'pv', journey: 'Pre-Victim' }), makeCase({ id: 'it', journey: 'Identity Theft' })];
    expect(canEscalate(makeAlert({ caseId: 'pv' }), cases)).toBe(true);
    expect(canEscalate(makeAlert({ caseId: 'pv', status: 'Dismissed' }), cases)).toBe(false);
    expect(canEscalate(makeAlert({ caseId: 'it' }), cases)).toBe(false);
    expect(canEscalate(makeAlert(), cases)).toBe(false);
  });

  it('shows triage progress', () => {
    expect(triageSteps({ clientId: 'c' }).map((s) => s.done)).toEqual([true, true, false]);
  });
});

describe('templates', () => {
  const t = (name: string, type: Template['type']): Template => ({
    id: name,
    name,
    type,
    subject: '',
    content: '',
    variables: [],
    createdAt: NOW,
    updatedAt: NOW,
  });

  it('finds variables once, in order', () => {
    expect(templateVariables('Hi {{ clientName }}', 'From {{consultantName}} to {{clientName}}')).toEqual([
      'clientName',
      'consultantName',
    ]);
  });

  it('fills known variables and leaves the rest visible', () => {
    const text = fillTemplate('Dear {{clientName}}, we did {{actionTaken}}.', { clientName: 'Elena' });
    expect(text).toBe('Dear Elena, we did {{actionTaken}}.');
    expect(unfilledVariables('Subject', text)).toEqual(['{{actionTaken}}']);
  });

  it('splits a body into text and variable chips', () => {
    expect(splitVariables('Hi {{name}}!')).toEqual([
      { text: 'Hi ', isVariable: false },
      { text: 'name', isVariable: true },
      { text: '!', isVariable: false },
    ]);
  });

  it('picks the template for an outcome and lists alert-outcome templates first', () => {
    const list = [
      t('Custom one', 'Custom'),
      t('No Action Required', 'Alert Outcome'),
      t('Alert Update: Action Taken', 'Alert Outcome'),
    ];
    expect(templateForOutcome(list, 'No action required')?.name).toBe('No Action Required');
    expect(templateForOutcome(list, 'Action taken')?.name).toBe('Alert Update: Action Taken');
    expect(templateForOutcome(list, 'Monitoring')).toBeUndefined();
    expect(templatesForAlertReply(list).map((x) => x.name)).toEqual([
      'No Action Required',
      'Alert Update: Action Taken',
      'Custom one',
    ]);
  });
});
