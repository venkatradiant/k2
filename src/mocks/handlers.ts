/**
 * Mock backend handlers. Each one implements an operation from
 * docs/05-data-contracts.md against the in-memory database, using the same
 * domain rules the real backend must apply. Audit entries are written here,
 * server-side, so the UI can never skip them.
 */
import * as req from '@/data/schemas/requests';
import { DEMO_ACCOUNT } from '@/data/fixtures';
import { openCaseFromAlert } from '@/domain/alertCase';
import { canEscalate } from '@/domain/alerts';
import { cannedReply, queryAuditDetails } from '@/domain/assistant';
import { completeStep, convertCase, openCase, timelineEvent, withLiveSla } from '@/domain/cases';
import { createId } from '@/domain/ids';
import { buildInsights } from '@/domain/insights';
import { isOverdue } from '@/domain/tasks';
import { templateVariables } from '@/domain/templates';
import type { Case, Client, Communication, User } from '@/types/domain';
import { sha256Hex } from '@/utils/sha256';
import { recordAudit, type MockDb } from './db';
import { HttpError, Router, notFound, ok, okList, parseBody, requireActor, type HandlerContext } from './http';

const TOKEN_PREFIX = 'kii-demo.';
export const tokenFor = (user: Pick<User, 'id'>) => `${TOKEN_PREFIX}${user.id}`;

export function userForToken(db: MockDb, token: string | null): User | null {
  if (!token?.startsWith(TOKEN_PREFIX)) return null;
  return db.users.find((u) => u.id === token.slice(TOKEN_PREFIX.length)) ?? null;
}

export interface AuthConfig {
  email: string;
  passwordHash: string;
}

const ctxFor = (c: HandlerContext) => ({ now: c.now, actor: requireActor(c), newId: createId });

function findCase(db: MockDb, id: string | undefined): Case {
  return db.cases.find((c) => c.id === id) ?? notFound('Case');
}
function findClient(db: MockDb, id: string | undefined): Client {
  return db.clients.find((c) => c.id === id) ?? notFound('Client');
}
function replace<T extends { id: string }>(list: T[], next: T): T {
  const i = list.findIndex((x) => x.id === next.id);
  if (i >= 0) list[i] = next;
  return next;
}
function addCommunication(
  db: MockDb,
  client: Client,
  message: Omit<Communication, 'id' | 'date' | 'sentBy'>,
  c: HandlerContext,
): Client {
  const actor = requireActor(c);
  const next: Client = {
    ...client,
    lastContactDate: c.now,
    communications: [
      { ...message, id: createId('msg'), date: c.now, sentBy: actor.name },
      ...(client.communications ?? []),
    ],
  };
  replace(db.clients, next);
  recordAudit(
    db,
    actor,
    {
      action: `Client contacted (${message.channel})`,
      details: message.subject,
      entityType: 'client',
      entityId: client.id,
    },
    c.now,
  );
  return next;
}

export function createRouter(auth: AuthConfig): Router {
  const r = new Router();

  // ---------- Auth ----------
  r.on(
    'POST',
    '/auth/login',
    ({ db, body }) => {
      const { email, password } = parseBody(req.loginRequest, body);
      const id = email.trim().toLowerCase();
      if (id !== auth.email || sha256Hex(`${id}:${password}`) !== auth.passwordHash)
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'The user ID or password is incorrect.');
      const user = db.users.find((u) => u.email === id) ?? notFound('User');
      return ok({ token: tokenFor(user), user });
    },
    { public: true },
  );
  r.on('GET', '/auth/session', (c) => ok(requireActor(c)));
  r.on('POST', '/auth/logout', () => ok({ ok: true }));

  r.on('GET', '/users', ({ db }) => okList(db.users));

  // ---------- Clients ----------
  r.on('GET', '/clients', ({ db }) => okList(db.clients));

  r.on('POST', '/intake', (c) => {
    const input = parseBody(req.intakeRequest, c.body);
    const ctx = ctxFor(c);
    const household = input.name;
    const principal = input.principalContact ?? household;
    const client: Client = {
      id: ctx.newId('client'),
      name: household,
      tier: input.tier,
      sensitivityLevel: input.sensitivityLevel,
      cadence: input.cadence,
      status: 'Onboarding',
      preferredContact: input.preferredContact,
      ...(input.email ? { email: input.email } : {}),
      ...(input.phone ? { phone: input.phone } : {}),
      householdName: /household$/i.test(household) ? household : `${household} household`,
      principalContact: principal,
      ...(input.dateOfBirth ? { dateOfBirth: input.dateOfBirth } : {}),
      ...(input.referringFirm ? { referringFirm: input.referringFirm } : {}),
      region: input.region,
      ...(input.city ? { city: input.city } : {}),
      serviceTier: input.serviceTier,
      vip: input.vip,
      agreementSigned: input.agreementSigned,
      members: [{ name: principal, relation: 'Principal' }],
      contract: { engagementDate: c.now, renewalNoticeDays: 90, billing: 'Annual' },
      touchpoints: [],
      createdAt: c.now,
    };
    c.db.clients.unshift(client);
    recordAudit(
      c.db,
      ctx.actor,
      { action: 'Created client', details: client.name, entityType: 'client', entityId: client.id },
      c.now,
    );

    const it = input.journey === 'Identity Theft';
    const opened = openCase(
      {
        clientId: client.id,
        clientName: client.name,
        journey: input.journey,
        incidentType: it ? 'Identity Theft' : 'No incident',
        severity: it ? 'High' : 'Low',
        status: 'Open',
        owner: ctx.actor.name,
        summary: it
          ? 'New client with an active identity theft incident.'
          : 'New client enrolled in Pre-Victim Onboarding.',
      },
      ctx,
    );
    c.db.cases.unshift(opened.case);
    c.db.documents.push(...opened.documents);
    recordAudit(
      c.db,
      ctx.actor,
      {
        action: 'Created case',
        details: `${opened.case.incidentType} for ${client.name}`,
        entityType: 'case',
        entityId: opened.case.id,
      },
      c.now,
    );
    return ok({ clientId: client.id, caseId: opened.case.id }, 201);
  });

  r.on('PATCH', '/clients/:id', (c) => {
    const client = findClient(c.db, c.params.id);
    const input = parseBody(req.updateClientRequest, c.body);
    const next: Client = { ...client };
    if (input.contract) next.contract = input.contract;
    if (input.dateOfBirth === null) delete next.dateOfBirth;
    else if (input.dateOfBirth) next.dateOfBirth = input.dateOfBirth;
    if (input.importantDates)
      next.importantDates = input.importantDates.map((d) => ({ ...d, id: d.id ?? createId('date') }));
    if (input.outreach) next.outreach = input.outreach.map((p) => ({ ...p, id: p.id ?? createId('out') }));
    return ok(replace(c.db.clients, next));
  });

  r.on('POST', '/clients/:id/touchpoints', (c) => {
    const client = findClient(c.db, c.params.id);
    const t = parseBody(req.touchpointRequest, c.body);
    const touchpoint = { ...t, id: createId('tp'), ...(t.notes ? { notes: t.notes } : {}) };
    if (!t.notes) delete touchpoint.notes;
    return ok(
      replace(c.db.clients, {
        ...client,
        lastContactDate: t.date,
        touchpoints: [touchpoint, ...(client.touchpoints ?? [])],
      }),
    );
  });

  r.on('POST', '/clients/:id/communications', (c) => {
    const client = findClient(c.db, c.params.id);
    const m = parseBody(req.communicationRequest, c.body);
    return ok(addCommunication(c.db, client, m, c), 201);
  });

  r.on('POST', '/clients/:id/reveal', (c) => {
    const client = findClient(c.db, c.params.id);
    recordAudit(
      c.db,
      requireActor(c),
      {
        action: 'Sensitive reveal',
        details: `Viewed contact details for ${client.name}`,
        entityType: 'client',
        entityId: client.id,
      },
      c.now,
    );
    return ok({ ok: true });
  });

  // ---------- Cases ----------
  r.on('GET', '/cases', ({ db, now }) => okList(db.cases.map((k) => withLiveSla(k, now))));
  r.on('GET', '/cases/:id', ({ db, params, now }) => ok(withLiveSla(findCase(db, params.id), now)));

  r.on('POST', '/cases', (c) => {
    const input = parseBody(req.createCaseRequest, c.body);
    const ctx = ctxFor(c);
    const client = c.db.clients.find((x) => x.id === input.clientId);
    const opened = openCase({ ...input, clientName: client?.name ?? 'Unassigned client' }, ctx);
    c.db.cases.unshift(opened.case);
    c.db.documents.push(...opened.documents);
    recordAudit(
      c.db,
      ctx.actor,
      {
        action: 'Created case',
        details: `${input.incidentType} for ${client?.name ?? 'unassigned client'}`,
        entityType: 'case',
        entityId: opened.case.id,
      },
      c.now,
    );
    return ok(opened.case, 201);
  });

  r.on('PATCH', '/cases/:id/status', (c) => {
    const k = findCase(c.db, c.params.id);
    const { status } = parseBody(req.caseStatusRequest, c.body);
    if (status === k.status) return ok(withLiveSla(k, c.now));
    const ctx = ctxFor(c);
    const next = replace(c.db.cases, {
      ...k,
      status,
      updatedAt: c.now,
      timeline: [...k.timeline, timelineEvent('status_change', `Status changed from ${k.status} to ${status}`, ctx)],
    });
    recordAudit(
      c.db,
      ctx.actor,
      {
        action: 'Changed case status',
        details: `${k.clientName}: ${k.status} → ${status}`,
        entityType: 'case',
        entityId: k.id,
      },
      c.now,
    );
    return ok(withLiveSla(next, c.now));
  });

  r.on('POST', '/cases/:id/notes', (c) => {
    const k = findCase(c.db, c.params.id);
    const { text } = parseBody(req.caseNoteRequest, c.body);
    const next = replace(c.db.cases, {
      ...k,
      updatedAt: c.now,
      timeline: [...k.timeline, timelineEvent('note', text, ctxFor(c))],
    });
    return ok(withLiveSla(next, c.now));
  });

  r.on('POST', '/cases/:id/complete-step', (c) => {
    const ctx = ctxFor(c);
    const k = findCase(c.db, c.params.id);
    const result = completeStep(k, ctx);
    replace(c.db.cases, result.case);
    recordAudit(
      c.db,
      ctx.actor,
      {
        action: 'Completed journey step',
        details: `${k.clientName}: Step ${result.from} → Step ${result.to} (${result.stepName})`,
        entityType: 'case',
        entityId: k.id,
      },
      c.now,
    );
    return ok(withLiveSla(result.case, c.now));
  });

  const convert = (c: HandlerContext, caseId: string | undefined) => {
    const ctx = ctxFor(c);
    const k = findCase(c.db, caseId);
    const input = parseBody(req.convertCaseRequest, c.body);
    const result = convertCase(k, input, c.db.documents, ctx);
    replace(c.db.cases, result.case);
    c.db.documents.push(...result.documents);
    recordAudit(
      c.db,
      ctx.actor,
      {
        action: 'Converted case',
        details: `${k.clientName}: Pre-Victim → Identity Theft (${input.source})`,
        entityType: 'case',
        entityId: k.id,
      },
      c.now,
    );
    return result.case;
  };
  r.on('POST', '/cases/:id/convert', (c) => ok(withLiveSla(convert(c, c.params.id), c.now)));

  r.on('POST', '/cases/:id/meetings', (c) => {
    const k = findCase(c.db, c.params.id);
    const m = parseBody(req.meetingRequest, c.body);
    const meeting = {
      id: createId('m'),
      type: m.type,
      date: m.date,
      mode: m.mode,
      ...(m.notes ? { notes: m.notes } : {}),
      ...(m.onBehalfOf ? { onBehalfOf: m.onBehalfOf } : {}),
    };
    const description = `${m.type} logged (${m.mode})${m.onBehalfOf ? ` on behalf of ${m.onBehalfOf}` : ''}`;
    const next = replace(c.db.cases, {
      ...k,
      meetings: [...(k.meetings ?? []), meeting],
      updatedAt: c.now,
      timeline: [...k.timeline, timelineEvent('communication', description, ctxFor(c))],
    });
    return ok(withLiveSla(next, c.now), 201);
  });

  // ---------- Alerts ----------
  const findAlert = (db: MockDb, id: string | undefined) => db.alerts.find((a) => a.id === id) ?? notFound('Alert');

  r.on('GET', '/alerts', ({ db }) => okList(db.alerts));

  r.on('POST', '/alerts/:id/link', (c) => {
    const a = findAlert(c.db, c.params.id);
    const { clientId } = parseBody(req.linkAlertRequest, c.body);
    const client = findClient(c.db, clientId);
    return ok(replace(c.db.alerts, { ...a, clientId: client.id, clientName: client.name, status: 'Triaged' }));
  });

  r.on('PATCH', '/alerts/:id', (c) => {
    const a = findAlert(c.db, c.params.id);
    const { status } = parseBody(req.alertStatusRequest, c.body);
    return ok(replace(c.db.alerts, { ...a, status }));
  });

  r.on('POST', '/alerts/:id/case', (c) => {
    const ctx = ctxFor(c);
    const a = findAlert(c.db, c.params.id);
    const client = c.db.clients.find((x) => x.id === a.clientId);
    const k = openCaseFromAlert(a, client, ctx);
    c.db.cases.unshift(k);
    replace(c.db.alerts, { ...a, caseId: k.id, status: 'Linked' });
    recordAudit(
      c.db,
      ctx.actor,
      {
        action: 'Created case from alert',
        details: `Case created for ${k.clientName} from alert ${a.id}`,
        entityType: 'case',
        entityId: k.id,
      },
      c.now,
    );
    return ok({ caseId: k.id }, 201);
  });

  r.on('POST', '/alerts/:id/escalate', (c) => {
    const a = findAlert(c.db, c.params.id);
    if (!canEscalate(a, c.db.cases))
      throw new HttpError(409, 'NOT_ESCALATABLE', 'Only alerts on an open Pre-Victim case can be escalated.');
    const k = convert(c, a.caseId);
    replace(c.db.alerts, { ...a, status: 'Linked' });
    return ok({ caseId: k.id });
  });

  r.on('POST', '/alerts/:id/reply', (c) => {
    const a = findAlert(c.db, c.params.id);
    const input = parseBody(req.alertReplyRequest, c.body);
    const client = a.clientId ? findClient(c.db, a.clientId) : notFound('Linked client');
    const template = c.db.templates.find((t) => t.id === input.templateId);
    addCommunication(
      c.db,
      client,
      {
        channel: 'Email',
        subject: input.subject,
        body: input.body,
        ...(template ? { templateName: template.name } : {}),
        alertId: a.id,
        alertType: a.type,
        alertTitle: a.title,
        outcome: input.outcome,
      },
      c,
    );
    const next = replace(c.db.alerts, {
      ...a,
      outcome: input.outcome,
      ...(input.dismiss ? { status: 'Dismissed' as const } : {}),
    });
    const linked = c.db.cases.find((k) => k.id === a.caseId);
    if (linked) {
      const description = `Emailed ${client.name} about "${a.title}". Outcome: ${input.outcome.toLowerCase()}.`;
      replace(c.db.cases, {
        ...linked,
        timeline: [...linked.timeline, timelineEvent('communication', description, ctxFor(c))],
      });
    }
    return ok(next);
  });

  // ---------- Tasks ----------
  r.on('GET', '/tasks', ({ db }) => okList(db.tasks));

  r.on('POST', '/tasks', (c) => {
    const ctx = ctxFor(c);
    const input = parseBody(req.createTaskRequest, c.body);
    const linked = input.caseId ? c.db.cases.find((k) => k.id === input.caseId) : undefined;
    const assignee = c.db.users.find((u) => u.name === input.owner);
    const task = {
      id: ctx.newId('task'),
      title: input.title,
      priority: input.priority,
      status: 'Todo' as const,
      owner: input.owner,
      ...(input.dueDate ? { dueDate: input.dueDate } : {}),
      // Work assigned to the Advisor or Cyber Expert is logged on their behalf.
      ...(assignee && assignee.id !== ctx.actor.id ? { onBehalfOf: assignee.role } : {}),
      ...(linked ? { caseId: linked.id, clientId: linked.clientId, clientName: linked.clientName } : {}),
      createdAt: c.now,
      aging: 0,
    };
    c.db.tasks.unshift(task);
    recordAudit(
      c.db,
      ctx.actor,
      { action: 'Created task', details: task.title, entityType: 'task', entityId: task.id },
      c.now,
    );
    return ok(task, 201);
  });

  r.on('PATCH', '/tasks/:id', (c) => {
    const t = c.db.tasks.find((x) => x.id === c.params.id) ?? notFound('Task');
    const { status } = parseBody(req.updateTaskRequest, c.body);
    return ok(replace(c.db.tasks, { ...t, status }));
  });

  // ---------- Documents ----------
  r.on('GET', '/documents', ({ db }) => okList(db.documents));
  r.on('PATCH', '/documents/:id', (c) => {
    const d = c.db.documents.find((x) => x.id === c.params.id) ?? notFound('Document');
    const { status } = parseBody(req.updateDocumentRequest, c.body);
    const receivedAt = status === 'Requested' ? d.receivedAt : (d.receivedAt ?? c.now);
    return ok(replace(c.db.documents, { ...d, status, ...(receivedAt ? { receivedAt } : {}) }));
  });

  // ---------- Templates ----------
  r.on('GET', '/templates', ({ db }) => okList(db.templates));
  r.on('POST', '/templates', (c) => {
    const ctx = ctxFor(c);
    const input = parseBody(req.templateRequest, c.body);
    const t = {
      ...input,
      id: ctx.newId('template'),
      variables: templateVariables(input.subject, input.content),
      createdAt: c.now,
      updatedAt: c.now,
    };
    if (!input.toneNotes) delete t.toneNotes;
    c.db.templates.push(t);
    recordAudit(
      c.db,
      ctx.actor,
      { action: 'Template added', details: t.name, entityType: 'template', entityId: t.id },
      c.now,
    );
    return ok(t, 201);
  });
  r.on('PUT', '/templates/:id', (c) => {
    const existing = c.db.templates.find((x) => x.id === c.params.id) ?? notFound('Template');
    const input = parseBody(req.templateRequest, c.body);
    const { toneNotes: _old, ...rest } = existing;
    const next = {
      ...rest,
      ...input,
      variables: templateVariables(input.subject, input.content),
      updatedAt: c.now,
    };
    if (!input.toneNotes) delete next.toneNotes;
    replace(c.db.templates, next);
    recordAudit(
      c.db,
      requireActor(c),
      { action: 'Template edited', details: next.name, entityType: 'template', entityId: next.id },
      c.now,
    );
    return ok(next);
  });
  r.on('DELETE', '/templates/:id', (c) => {
    const t = c.db.templates.find((x) => x.id === c.params.id) ?? notFound('Template');
    c.db.templates = c.db.templates.filter((x) => x.id !== t.id);
    recordAudit(
      c.db,
      requireActor(c),
      { action: 'Template deleted', details: t.id, entityType: 'template', entityId: t.id },
      c.now,
    );
    return ok({ ok: true });
  });

  // ---------- Workspace ----------
  r.on('GET', '/connectors', ({ db }) => okList(db.connectors));
  r.on('POST', '/connectors/:id/sync', ({ db, params }) => {
    const connector = db.connectors.find((x) => x.id === params.id) ?? notFound('Connector');
    // Simulated: nothing is imported while there is no real connection.
    return ok({ connector, imported: 0 });
  });
  r.on('GET', '/audit-log', ({ db }) => okList(db.auditLog));
  r.on('GET', '/onboarding', ({ db }) => okList(db.onboarding));
  r.on('GET', '/notifications', ({ db }) => okList(db.notifications));
  r.on('POST', '/notifications/read-all', ({ db }) => {
    db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
    return ok({ ok: true });
  });
  r.on('POST', '/notifications/:id/read', ({ db, params }) => {
    const n = db.notifications.find((x) => x.id === params.id) ?? notFound('Notification');
    return ok(replace(db.notifications, { ...n, read: true }));
  });
  r.on('GET', '/drafts', ({ db }) => okList(db.drafts));
  r.on('POST', '/drafts', (c) => {
    const input = parseBody(req.draftRequest, c.body);
    const client = findClient(c.db, input.clientId);
    const draft = { ...input, id: createId('draft'), clientName: client.name, createdAt: c.now, updatedAt: c.now };
    c.db.drafts.unshift(draft);
    return ok(draft, 201);
  });
  r.on('GET', '/insights', ({ db, now }) =>
    okList(
      buildInsights(
        db.cases.map((k) => withLiveSla(k, now)),
        now,
      ),
    ),
  );

  // ---------- Assistant ----------
  r.on('POST', '/assistant/messages', (c) => {
    const actor = requireActor(c);
    const { text } = parseBody(req.assistantRequest, c.body);
    const reply = cannedReply(text, {
      untriaged: c.db.alerts.filter((a) => a.status === 'New').length,
      overdue: c.db.tasks.filter((t) => isOverdue(t, c.now)).length,
      slaRisk: c.db.cases.map((k) => withLiveSla(k, c.now)).filter((k) => k.status !== 'Closed' && k.slaRisk === 'risk')
        .length,
    });
    recordAudit(c.db, actor, { action: 'AI Chat query', details: queryAuditDetails(text) }, c.now);
    return ok({
      id: createId('assistant'),
      role: 'assistant',
      content: reply.content,
      timestamp: c.now,
      ...(reply.actions.length ? { actions: reply.actions } : {}),
    });
  });

  return r;
}

export const DEFAULT_AUTH: AuthConfig = { email: DEMO_ACCOUNT.email, passwordHash: DEMO_ACCOUNT.passwordHash };
