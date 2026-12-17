/**
 * Typed endpoint functions, one per backend operation. The contract each one
 * relies on is documented in docs/05-data-contracts.md.
 */
import { z } from 'zod';
import * as s from '@/data/schemas/entities';
import type * as r from '@/data/schemas/requests';
import type { AlertStatus, CaseStatus, DocumentStatus, TaskStatus } from '@/types/domain';
import { envelope, listEnvelope, request } from './client';

interface Opts {
  signal?: AbortSignal;
}
const enc = encodeURIComponent;

const list = async <T>(path: string, item: z.ZodType<T>, o?: Opts): Promise<T[]> =>
  (await request(path, listEnvelope(item), o?.signal ? { signal: o.signal } : {})).data;
const one = async <T>(path: string, item: z.ZodType<T>, o?: Opts): Promise<T> =>
  (await request(path, envelope(item), o?.signal ? { signal: o.signal } : {})).data;
const send = async <T>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  item: z.ZodType<T>,
  body?: unknown,
): Promise<T> => (await request(path, envelope(item), { method, ...(body !== undefined ? { body } : {}) })).data;

const sessionSchema = z.object({ token: z.string(), user: s.userSchema });
const okSchema = z.object({ ok: z.literal(true) });
const caseWithIdSchema = z.object({ caseId: z.string() });
const intakeResultSchema = z.object({ clientId: z.string(), caseId: z.string() });
const syncResultSchema = z.object({ connector: s.connectorSchema, imported: z.number().int().nonnegative() });

export const authApi = {
  login: (body: r.LoginRequest) => send('POST', '/auth/login', sessionSchema, body),
  session: (o?: Opts) => one('/auth/session', s.userSchema, o),
  logout: () => send('POST', '/auth/logout', okSchema),
};

export const usersApi = {
  list: (o?: Opts) => list('/users', s.userSchema, o),
};

export const clientsApi = {
  list: (o?: Opts) => list('/clients', s.clientSchema, o),
  intake: (body: r.IntakeRequest) => send('POST', '/intake', intakeResultSchema, body),
  update: (id: string, body: r.UpdateClientRequest) => send('PATCH', `/clients/${enc(id)}`, s.clientSchema, body),
  addTouchpoint: (id: string, body: r.TouchpointRequest) =>
    send('POST', `/clients/${enc(id)}/touchpoints`, s.clientSchema, body),
  addCommunication: (id: string, body: r.CommunicationRequest) =>
    send('POST', `/clients/${enc(id)}/communications`, s.clientSchema, body),
  /** Records a sensitive reveal in the audit log before contact details are shown. */
  reveal: (id: string) => send('POST', `/clients/${enc(id)}/reveal`, okSchema),
};

export const casesApi = {
  list: (o?: Opts) => list('/cases', s.caseSchema, o),
  get: (id: string, o?: Opts) => one(`/cases/${enc(id)}`, s.caseSchema, o),
  create: (body: r.CreateCaseRequest) => send('POST', '/cases', s.caseSchema, body),
  setStatus: (id: string, status: CaseStatus) => send('PATCH', `/cases/${enc(id)}/status`, s.caseSchema, { status }),
  addNote: (id: string, text: string) => send('POST', `/cases/${enc(id)}/notes`, s.caseSchema, { text }),
  completeStep: (id: string) => send('POST', `/cases/${enc(id)}/complete-step`, s.caseSchema),
  convert: (id: string, body: r.ConvertCaseRequest) => send('POST', `/cases/${enc(id)}/convert`, s.caseSchema, body),
  addMeeting: (id: string, body: r.MeetingRequest) => send('POST', `/cases/${enc(id)}/meetings`, s.caseSchema, body),
};

export const alertsApi = {
  list: (o?: Opts) => list('/alerts', s.alertSchema, o),
  link: (id: string, clientId: string) => send('POST', `/alerts/${enc(id)}/link`, s.alertSchema, { clientId }),
  setStatus: (id: string, status: AlertStatus) => send('PATCH', `/alerts/${enc(id)}`, s.alertSchema, { status }),
  openCase: (id: string) => send('POST', `/alerts/${enc(id)}/case`, caseWithIdSchema),
  escalate: (id: string, body: r.ConvertCaseRequest) =>
    send('POST', `/alerts/${enc(id)}/escalate`, caseWithIdSchema, body),
  reply: (id: string, body: r.AlertReplyRequest) => send('POST', `/alerts/${enc(id)}/reply`, s.alertSchema, body),
};

export const tasksApi = {
  list: (o?: Opts) => list('/tasks', s.taskSchema, o),
  create: (body: r.CreateTaskRequest) => send('POST', '/tasks', s.taskSchema, body),
  setStatus: (id: string, status: TaskStatus) => send('PATCH', `/tasks/${enc(id)}`, s.taskSchema, { status }),
};

export const documentsApi = {
  list: (o?: Opts) => list('/documents', s.documentSchema, o),
  setStatus: (id: string, status: DocumentStatus) =>
    send('PATCH', `/documents/${enc(id)}`, s.documentSchema, { status }),
};

export const templatesApi = {
  list: (o?: Opts) => list('/templates', s.templateSchema, o),
  create: (body: r.TemplateRequest) => send('POST', '/templates', s.templateSchema, body),
  update: (id: string, body: r.TemplateRequest) => send('PUT', `/templates/${enc(id)}`, s.templateSchema, body),
  remove: (id: string) => send('DELETE', `/templates/${enc(id)}`, okSchema),
};

export const workspaceApi = {
  connectors: (o?: Opts) => list('/connectors', s.connectorSchema, o),
  syncConnector: (id: string) => send('POST', `/connectors/${enc(id)}/sync`, syncResultSchema),
  auditLog: (o?: Opts) => list('/audit-log', s.auditLogEntrySchema, o),
  onboarding: (o?: Opts) => list('/onboarding', s.onboardingChecklistSchema, o),
  notifications: (o?: Opts) => list('/notifications', s.notificationSchema, o),
  markNotificationRead: (id: string) => send('POST', `/notifications/${enc(id)}/read`, s.notificationSchema),
  markAllNotificationsRead: () => send('POST', '/notifications/read-all', okSchema),
  drafts: (o?: Opts) => list('/drafts', s.draftSchema, o),
  createDraft: (body: r.DraftRequest) => send('POST', '/drafts', s.draftSchema, body),
  insights: (o?: Opts) => list('/insights', s.insightSchema, o),
};

export const assistantApi = {
  send: (body: r.AssistantRequest) => send('POST', '/assistant/messages', s.chatMessageSchema, body),
};
