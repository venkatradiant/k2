/**
 * Request bodies. Shared by the API client (to type what it sends) and the
 * mock server (to validate what it receives), so both sides agree.
 */
import { z } from 'zod';
import {
  ALERT_OUTCOMES,
  ALERT_STATUSES,
  BILLING_TERMS,
  CASE_STATUSES,
  CLIENT_TIERS,
  COMMUNICATION_CHANNELS,
  CONTACT_CADENCES,
  CONVERSION_SOURCES,
  DOCUMENT_STATUSES,
  DRAFT_TYPES,
  INCIDENT_TYPES,
  JOURNEYS,
  MEETING_MODES,
  MEETING_TYPES,
  OUTREACH_CHANNELS,
  OUTREACH_FREQUENCIES,
  REGIONS,
  SENSITIVITY_LEVELS,
  SERVICE_TIERS,
  SEVERITIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TOUCHPOINT_TYPES,
  chatContextSchema,
} from './entities';

const text = z.string().trim().min(1);
const date = z.coerce.date();
/** Optional free text: blank is treated as absent. */
const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v));

export const loginRequest = z.object({ email: z.string().trim().min(1), password: z.string().min(1) });

export const createCaseRequest = z.object({
  clientId: text,
  journey: z.enum(JOURNEYS),
  incidentType: z.enum(INCIDENT_TYPES),
  severity: z.enum(SEVERITIES),
  status: z.enum(CASE_STATUSES).default('Open'),
  owner: text,
  summary: optionalText,
});

export const caseStatusRequest = z.object({ status: z.enum(CASE_STATUSES) });
export const caseNoteRequest = z.object({ text });
export const convertCaseRequest = z.object({ source: z.enum(CONVERSION_SOURCES), reason: text });
export const meetingRequest = z.object({
  type: z.enum(MEETING_TYPES),
  date,
  mode: z.enum(MEETING_MODES),
  notes: z.string().trim().optional(),
  onBehalfOf: z.string().optional(),
});

export const createTaskRequest = z.object({
  title: text,
  priority: z.enum(TASK_PRIORITIES),
  owner: text,
  caseId: z.string().optional(),
  dueDate: date.optional(),
});
export const updateTaskRequest = z.object({ status: z.enum(TASK_STATUSES) });

export const intakeRequest = z.object({
  name: text,
  principalContact: optionalText,
  dateOfBirth: date.optional(),
  email: optionalText,
  phone: optionalText,
  referringFirm: optionalText,
  region: z.enum(REGIONS),
  city: optionalText,
  serviceTier: z.enum(SERVICE_TIERS),
  tier: z.enum(CLIENT_TIERS),
  sensitivityLevel: z.enum(SENSITIVITY_LEVELS),
  cadence: z.enum(CONTACT_CADENCES),
  preferredContact: text,
  vip: z.boolean(),
  agreementSigned: z.boolean(),
  journey: z.enum(JOURNEYS),
});

export const updateClientRequest = z.object({
  contract: z
    .object({
      engagementDate: date.optional(),
      endDate: date.optional(),
      renewalNoticeDays: z.number().int().nonnegative(),
      billing: z.enum(BILLING_TERMS),
      termYears: z.union([z.literal(1), z.literal(3)]).optional(),
    })
    .optional(),
  /** null clears the date of birth. */
  dateOfBirth: date.nullable().optional(),
  importantDates: z.array(z.object({ id: z.string().optional(), label: text, date })).optional(),
  outreach: z
    .array(
      z.object({
        id: z.string().optional(),
        title: text,
        frequency: z.enum(OUTREACH_FREQUENCIES),
        channel: z.enum(OUTREACH_CHANNELS),
        startDate: date,
      }),
    )
    .optional(),
});

export const touchpointRequest = z.object({
  type: z.enum(TOUCHPOINT_TYPES),
  date,
  mode: z.enum(MEETING_MODES),
  notes: z.string().trim().optional(),
});

export const communicationRequest = z.object({
  channel: z.enum(COMMUNICATION_CHANNELS),
  subject: text,
  body: z.string().optional(),
  templateName: z.string().optional(),
});

export const linkAlertRequest = z.object({ clientId: text });
export const alertStatusRequest = z.object({ status: z.enum(ALERT_STATUSES) });
export const alertReplyRequest = z.object({
  templateId: z.string().optional(),
  subject: text,
  body: text,
  outcome: z.enum(ALERT_OUTCOMES),
  dismiss: z.boolean(),
});

export const updateDocumentRequest = z.object({ status: z.enum(DOCUMENT_STATUSES) });

export const templateRequest = z.object({
  name: text,
  type: z.enum(DRAFT_TYPES),
  subject: text,
  content: text,
  toneNotes: z.string().trim().optional(),
});

export const draftRequest = z.object({
  clientId: text,
  caseId: z.string().optional(),
  type: z.enum(DRAFT_TYPES),
  subject: text,
  content: text,
});

export const assistantRequest = z.object({ text, context: chatContextSchema.optional() });

export type LoginRequest = z.input<typeof loginRequest>;
export type CreateCaseRequest = z.input<typeof createCaseRequest>;
export type ConvertCaseRequest = z.input<typeof convertCaseRequest>;
export type MeetingRequest = z.input<typeof meetingRequest>;
export type CreateTaskRequest = z.input<typeof createTaskRequest>;
export type IntakeRequest = z.input<typeof intakeRequest>;
export type UpdateClientRequest = z.input<typeof updateClientRequest>;
export type TouchpointRequest = z.input<typeof touchpointRequest>;
export type CommunicationRequest = z.input<typeof communicationRequest>;
export type AlertReplyRequest = z.input<typeof alertReplyRequest>;
export type TemplateRequest = z.input<typeof templateRequest>;
export type DraftRequest = z.input<typeof draftRequest>;
export type AssistantRequest = z.input<typeof assistantRequest>;
