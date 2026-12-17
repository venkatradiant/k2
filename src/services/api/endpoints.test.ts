import { describe, expect, it } from 'vitest';
import { setupMockApi, TEST_EMAIL, TEST_PASSWORD } from '@/test/mockApi';
import { ApiError } from './client';
import {
  alertsApi,
  authApi,
  casesApi,
  clientsApi,
  documentsApi,
  tasksApi,
  templatesApi,
  usersApi,
  workspaceApi,
  assistantApi,
} from './endpoints';
import { getSessionToken } from './session';

const NOW = new Date('2026-10-30T10:00:00');

describe('API contract against the mock server', () => {
  it('returns every collection in a shape that passes its schema, with real Date objects', async () => {
    setupMockApi({ now: () => NOW });
    const [
      clients,
      cases,
      alerts,
      tasks,
      documents,
      templates,
      users,
      connectors,
      audit,
      onboarding,
      notifications,
      drafts,
      insights,
    ] = await Promise.all([
      clientsApi.list(),
      casesApi.list(),
      alertsApi.list(),
      tasksApi.list(),
      documentsApi.list(),
      templatesApi.list(),
      usersApi.list(),
      workspaceApi.connectors(),
      workspaceApi.auditLog(),
      workspaceApi.onboarding(),
      workspaceApi.notifications(),
      workspaceApi.drafts(),
      workspaceApi.insights(),
    ]);
    // Same volumes as the prototype's sample data.
    expect(clients).toHaveLength(14);
    expect(cases).toHaveLength(12);
    expect(alerts).toHaveLength(22);
    expect(tasks).toHaveLength(43);
    expect(documents).toHaveLength(13);
    expect(templates).toHaveLength(10);
    expect(users).toHaveLength(4);
    expect(connectors).toHaveLength(3);
    expect(audit.length).toBeGreaterThanOrEqual(8);
    expect(onboarding).toHaveLength(2);
    expect(notifications.length).toBeGreaterThan(5);
    expect(drafts).toHaveLength(3);
    expect(insights.length).toBeGreaterThanOrEqual(3);
    expect(cases[0]?.createdAt).toBeInstanceOf(Date);
    expect(cases.map((c) => c.id)).toEqual(expect.arrayContaining(['case-r', 'case-w', 'case-1']));
  });

  it('signs in with the right password and rejects the wrong one', async () => {
    setupMockApi({ signedIn: false });
    await expect(authApi.login({ email: TEST_EMAIL, password: 'nope' })).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
    const session = await authApi.login({ email: ` ${TEST_EMAIL.toUpperCase()} `, password: TEST_PASSWORD });
    expect(session.user.name).toBe('Kate Kortsch');
    expect(getSessionToken()).toBeNull(); // storing the token is the AuthProvider's job
  });

  it('rejects requests without a session', async () => {
    setupMockApi({ signedIn: false });
    await expect(casesApi.list()).rejects.toBeInstanceOf(ApiError);
    await expect(casesApi.list()).rejects.toMatchObject({ status: 401 });
  });

  it('returns validation errors for bad input and 404 for unknown records', async () => {
    setupMockApi();
    await expect(tasksApi.create({ title: '  ', priority: 'High', owner: 'Kate Kortsch' })).rejects.toMatchObject({
      status: 422,
      code: 'VALIDATION_ERROR',
    });
    await expect(casesApi.get('nope')).rejects.toMatchObject({ status: 404 });
  });

  it('runs the alert → client → case flow and writes the audit trail', async () => {
    const server = setupMockApi({ now: () => NOW });
    const linked = await alertsApi.link('alert-3', 'client-2');
    expect(linked).toMatchObject({ clientId: 'client-2', clientName: 'Daniel Okafor', status: 'Triaged' });
    const { caseId } = await alertsApi.openCase('alert-3');
    const created = await casesApi.get(caseId);
    expect(created).toMatchObject({
      journey: 'Identity Theft',
      step: 1,
      incidentType: 'Identity Theft',
      owner: 'Kate Kortsch',
    });
    expect(server.db.alerts.find((a) => a.id === 'alert-3')).toMatchObject({ caseId, status: 'Linked' });
    expect(server.db.auditLog[0]).toMatchObject({ action: 'Created case from alert', entityId: caseId });
    await expect(alertsApi.openCase('alert-9')).rejects.toMatchObject({ code: 'ALERT_NOT_LINKED' });
  });

  it('escalates an alert on a Pre-Victim case and replies to the client', async () => {
    const server = setupMockApi({ now: () => NOW });
    const { caseId } = await alertsApi.escalate('alert-w', {
      source: 'Vendor alert',
      reason: 'Client did not open the account',
    });
    const k = await casesApi.get(caseId);
    expect(k).toMatchObject({ journey: 'Identity Theft', step: 1, hoursUsed: 0, severity: 'High' });
    expect(k.convertedFrom).toMatchObject({ source: 'Vendor alert', fromStep: 3 });
    // The four Identity Theft documents are requested on conversion.
    const docs = (await documentsApi.list()).filter((d) => d.caseId === caseId);
    expect(docs.map((d) => d.type)).toEqual(
      expect.arrayContaining(['LPOA', 'Police Report', 'FTC Report', 'IC3 Report']),
    );

    const reply = await alertsApi.reply('alert-w', {
      subject: 'About the alert',
      body: 'We reviewed it.',
      outcome: 'Action taken',
      dismiss: true,
    });
    expect(reply).toMatchObject({ outcome: 'Action taken', status: 'Dismissed' });
    const client = server.db.clients.find((c) => c.id === 'client-w');
    expect(client?.communications?.[0]).toMatchObject({
      alertId: 'alert-w',
      outcome: 'Action taken',
      sentBy: 'Kate Kortsch',
    });
    expect(server.db.cases.find((c) => c.id === caseId)?.timeline.at(-1)?.description).toContain(
      'Emailed James Whitfield',
    );
  });

  it('completes journey steps until the last one', async () => {
    setupMockApi();
    let k = await casesApi.get('case-w');
    expect(k.step).toBe(3);
    k = await casesApi.completeStep('case-w');
    k = await casesApi.completeStep('case-w');
    expect(k.step).toBe(5);
    await expect(casesApi.completeStep('case-w')).rejects.toMatchObject({ status: 409, code: 'LAST_STEP' });
  });

  it('creates and updates templates, computing their variables server-side', async () => {
    setupMockApi();
    const t = await templatesApi.create({
      name: 'Hi',
      type: 'Custom',
      subject: 'Hello {{clientName}}',
      content: 'From {{consultantName}}',
    });
    expect(t.variables).toEqual(['clientName', 'consultantName']);
    const u = await templatesApi.update(t.id, {
      name: 'Hi 2',
      type: 'Custom',
      subject: 'Hello',
      content: 'Body',
      toneNotes: '',
    });
    expect(u).toMatchObject({ name: 'Hi 2', variables: [] });
    expect(u.toneNotes).toBeUndefined();
    await templatesApi.remove(t.id);
    expect((await templatesApi.list()).some((x) => x.id === t.id)).toBe(false);
  });

  it('answers the assistant with canned replies and audits the query', async () => {
    const server = setupMockApi();
    const reply = await assistantApi.send({ text: 'Give me a tour' });
    expect(reply.content).toContain('60-second tour');
    expect(reply.actions?.[0]).toMatchObject({ type: 'open_page' });
    expect(server.db.auditLog[0]).toMatchObject({ action: 'AI Chat query', details: 'Query: "Give me a tour"' });
  });

  it('simulates failures in the error scenario', async () => {
    setupMockApi({ scenario: 'error' });
    await expect(casesApi.list()).rejects.toMatchObject({ status: 500, code: 'SIMULATED_FAILURE' });
  });
});
