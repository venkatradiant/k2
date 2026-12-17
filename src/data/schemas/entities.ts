/**
 * Data contracts. Every entity the API returns is described once here; the
 * TypeScript types are inferred from these schemas, and the API client parses
 * every response with them, so a malformed payload fails at the boundary
 * instead of deep inside a component.
 *
 * Dates travel as ISO-8601 strings and are parsed into Date objects.
 */
import { z } from 'zod';
import './zodConfig';

const isoDate = z.coerce.date();
const id = z.string().min(1);

// ---------- Enumerations ----------
export const CLIENT_TIERS = ['Ultra-HNW', 'Fortune 100 Exec', 'Financial Institution'] as const;
export const CLIENT_STATUSES = ['Active', 'Onboarding', 'Dormant'] as const;
export const SENSITIVITY_LEVELS = ['Critical', 'High', 'Standard'] as const;
export const CONTACT_CADENCES = ['Weekly', 'Bi-weekly', 'Monthly', 'Quarterly', 'Annual'] as const;
export const PREFERRED_CONTACTS = ['Secure Email', 'Phone', 'Secure Portal', 'In Person', 'Email'] as const;
export const REGIONS = ['United States', 'Canada', 'European Union'] as const;
export const SERVICE_TIERS = ['Tier I', 'Tier II', 'Tier III'] as const;
export const BILLING_TERMS = ['Up front', 'Annual', 'Every 3 years'] as const;
export const OUTREACH_FREQUENCIES = ['Monthly', 'Quarterly'] as const;
export const OUTREACH_CHANNELS = ['Email', 'Mailed letter'] as const;
export const COMMUNICATION_CHANNELS = ['Email', 'Mailed card', 'E-greeting', 'Phone'] as const;
export const ALERT_OUTCOMES = ['No action required', 'Action taken', 'Monitoring'] as const;
export const TOUCHPOINT_TYPES = [
  'Quarterly touchpoint',
  'Annual touchpoint',
  'Annual meeting',
  'Annual review',
] as const;
export const MEETING_MODES = ['In-person', 'Remote'] as const;
export const JOURNEYS = ['Pre-Victim', 'Identity Theft'] as const;
export const MEETING_TYPES = [
  'Introductory meeting',
  'Engagement meeting',
  'Remediation engagement meeting',
  'Status update meeting',
  'Weekly case review',
] as const;
export const CONVERSION_SOURCES = ['Vendor alert', 'Client phone report', 'Manual entry'] as const;
export const CASE_STATUSES = ['Open', 'Monitoring', 'Waiting on Client', 'Waiting on Vendor', 'Closed'] as const;
export const SEVERITIES = ['High', 'Medium', 'Low'] as const;
export const SLA_RISKS = ['safe', 'warning', 'risk'] as const;
export const INCIDENT_TYPES = [
  'No incident',
  'Identity Theft',
  'Financial Fraud',
  'Dark Web Exposure',
  'Medical Breach',
  'Account Takeover',
  'Cyber Incident',
  'Data Breach',
] as const;
export const TIMELINE_EVENT_TYPES = [
  'note',
  'status_change',
  'alert_linked',
  'task_created',
  'document_received',
  'communication',
] as const;
export const ALERT_SOURCES = ['Equifax', 'Email Forward', 'Manual Entry'] as const;
export const ALERT_TYPES = ['Financial', 'Identity', 'Dark Web', 'Medical', 'Other'] as const;
export const ALERT_STATUSES = ['New', 'Triaged', 'Linked', 'Dismissed'] as const;
export const CONFIDENCE_LEVELS = ['High', 'Medium', 'Low'] as const;
export const TASK_PRIORITIES = ['Urgent', 'High', 'Medium', 'Low'] as const;
export const TASK_STATUSES = ['Todo', 'In Progress', 'Blocked', 'Done'] as const;
export const DOCUMENT_TYPES = [
  'LPOA',
  'Police Report',
  'FTC Report',
  'IC3 Report',
  'Engagement Agreement',
  'Intake Form',
  'ID Documents',
  'SOW',
  'Remediation Notes',
  'Other',
] as const;
export const DOCUMENT_STATUSES = ['Requested', 'Received', 'Notarized', 'Verified', 'Not Applicable'] as const;
export const DRAFT_TYPES = [
  'Alert Outcome',
  'Acknowledge Alert',
  'Request Docs',
  'Status Update',
  'No-News Check-in',
  'Cyber Tip',
  'Greeting',
  'Custom',
] as const;
export const USER_ROLES = ['Client Specialist', 'Advisor', 'Cyber Expert', 'Admin'] as const;
export const CONNECTOR_TYPES = ['Vendor Import', 'Email Inbox', 'API', 'Manual'] as const;
export const CONNECTOR_STATUSES = ['Active', 'Inactive', 'Error'] as const;
export const NOTIFICATION_TYPES = ['reminder', 'aging_warning', 'sla_risk', 'new_alert', 'task_due'] as const;

// ---------- Users ----------
export const userSchema = z.object({
  id,
  name: z.string(),
  email: z.string(),
  role: z.enum(USER_ROLES),
});

// ---------- Clients ----------
export const householdMemberSchema = z.object({ name: z.string(), relation: z.string() });
export const contractTermSchema = z.object({
  engagementDate: isoDate.optional(),
  endDate: isoDate.optional(),
  renewalNoticeDays: z.number().int().nonnegative(),
  billing: z.enum(BILLING_TERMS),
  termYears: z.union([z.literal(1), z.literal(3)]).optional(),
});
export const importantDateSchema = z.object({ id, label: z.string(), date: isoDate });
export const outreachPlanSchema = z.object({
  id,
  title: z.string(),
  frequency: z.enum(OUTREACH_FREQUENCIES),
  channel: z.enum(OUTREACH_CHANNELS),
  startDate: isoDate,
});
export const communicationSchema = z.object({
  id,
  date: isoDate,
  channel: z.enum(COMMUNICATION_CHANNELS),
  subject: z.string(),
  body: z.string().optional(),
  sentBy: z.string(),
  templateName: z.string().optional(),
  alertId: z.string().optional(),
  alertType: z.enum(ALERT_TYPES).optional(),
  alertTitle: z.string().optional(),
  outcome: z.enum(ALERT_OUTCOMES).optional(),
});
export const touchpointSchema = z.object({
  id,
  date: isoDate,
  type: z.enum(TOUCHPOINT_TYPES),
  mode: z.enum(MEETING_MODES),
  notes: z.string().optional(),
});

export const clientSchema = z.object({
  id,
  name: z.string(),
  tier: z.enum(CLIENT_TIERS),
  sensitivityLevel: z.enum(SENSITIVITY_LEVELS),
  status: z.enum(CLIENT_STATUSES),
  preferredContact: z.string(),
  cadence: z.enum(CONTACT_CADENCES),
  email: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  createdAt: isoDate,
  lastContactDate: isoDate.optional(),
  notes: z.string().optional(),
  householdName: z.string().optional(),
  principalContact: z.string().optional(),
  region: z.enum(REGIONS).optional(),
  city: z.string().optional(),
  serviceTier: z.enum(SERVICE_TIERS).optional(),
  vip: z.boolean().optional(),
  referringFirm: z.string().optional(),
  agreementSigned: z.boolean().optional(),
  members: z.array(householdMemberSchema).optional(),
  contract: contractTermSchema.optional(),
  touchpoints: z.array(touchpointSchema).optional(),
  dateOfBirth: isoDate.optional(),
  importantDates: z.array(importantDateSchema).optional(),
  outreach: z.array(outreachPlanSchema).optional(),
  communications: z.array(communicationSchema).optional(),
});

// ---------- Cases ----------
export const timelineEventSchema = z.object({
  id,
  timestamp: isoDate,
  type: z.enum(TIMELINE_EVENT_TYPES),
  description: z.string(),
  user: z.string().optional(),
});
export const meetingSchema = z.object({
  id,
  date: isoDate,
  type: z.enum(MEETING_TYPES),
  mode: z.enum(MEETING_MODES),
  notes: z.string().optional(),
  onBehalfOf: z.string().optional(),
});
export const caseConversionSchema = z.object({
  source: z.enum(CONVERSION_SOURCES),
  reason: z.string(),
  date: isoDate,
  fromStep: z.number().int().positive(),
});
export const caseSchema = z.object({
  id,
  clientId: z.string(),
  clientName: z.string(),
  incidentType: z.enum(INCIDENT_TYPES),
  status: z.enum(CASE_STATUSES),
  severity: z.enum(SEVERITIES),
  slaDeadline: isoDate.optional(),
  slaRisk: z.enum(SLA_RISKS),
  owner: z.string(),
  collaborators: z.array(z.string()),
  createdAt: isoDate,
  updatedAt: isoDate,
  summary: z.string().optional(),
  timeline: z.array(timelineEventSchema),
  journey: z.enum(JOURNEYS).optional(),
  step: z.number().int().positive().optional(),
  hoursUsed: z.number().nonnegative().optional(),
  convertedFrom: caseConversionSchema.optional(),
  meetings: z.array(meetingSchema).optional(),
});

// ---------- Alerts ----------
export const alertSchema = z.object({
  id,
  receivedAt: isoDate,
  source: z.enum(ALERT_SOURCES),
  type: z.enum(ALERT_TYPES),
  severity: z.enum(SEVERITIES),
  confidence: z.enum(CONFIDENCE_LEVELS),
  clientId: z.string().optional(),
  clientName: z.string().optional(),
  caseId: z.string().optional(),
  status: z.enum(ALERT_STATUSES),
  title: z.string(),
  description: z.string(),
  rawContent: z.string().optional(),
  aiSuggestion: z.string().optional(),
  outcome: z.enum(ALERT_OUTCOMES).optional(),
});

// ---------- Tasks ----------
export const taskSchema = z.object({
  id,
  title: z.string(),
  description: z.string().optional(),
  priority: z.enum(TASK_PRIORITIES),
  status: z.enum(TASK_STATUSES),
  dueDate: isoDate.optional(),
  owner: z.string(),
  clientId: z.string().optional(),
  clientName: z.string().optional(),
  caseId: z.string().optional(),
  createdAt: isoDate,
  aging: z.number().int().nonnegative(),
  blockedReason: z.string().optional(),
  onBehalfOf: z.string().optional(),
});

// ---------- Documents ----------
export const documentSchema = z.object({
  id,
  clientId: z.string(),
  caseId: z.string().optional(),
  type: z.enum(DOCUMENT_TYPES),
  status: z.enum(DOCUMENT_STATUSES),
  name: z.string(),
  requestedAt: isoDate.optional(),
  receivedAt: isoDate.optional(),
  notes: z.string().optional(),
});

// ---------- Templates and drafts ----------
export const templateSchema = z.object({
  id,
  name: z.string(),
  type: z.enum(DRAFT_TYPES),
  subject: z.string(),
  content: z.string(),
  variables: z.array(z.string()),
  toneNotes: z.string().optional(),
  createdAt: isoDate,
  updatedAt: isoDate,
});
export const draftSchema = z.object({
  id,
  clientId: z.string(),
  clientName: z.string(),
  caseId: z.string().optional(),
  type: z.enum(DRAFT_TYPES),
  subject: z.string(),
  content: z.string(),
  createdAt: isoDate,
  updatedAt: isoDate,
});

// ---------- Workspace ----------
export const connectorSchema = z.object({
  id,
  name: z.string(),
  type: z.enum(CONNECTOR_TYPES),
  status: z.enum(CONNECTOR_STATUSES),
  lastSync: isoDate.optional(),
  description: z.string(),
});
export const auditLogEntrySchema = z.object({
  id,
  timestamp: isoDate,
  userId: z.string(),
  userName: z.string(),
  action: z.string(),
  details: z.string(),
  entityType: z.string().optional(),
  entityId: z.string().optional(),
});
export const onboardingItemSchema = z.object({
  id,
  title: z.string(),
  completed: z.boolean(),
  completedAt: isoDate.optional(),
  notes: z.string().optional(),
});
export const onboardingChecklistSchema = z.object({
  id,
  clientId: z.string(),
  clientName: z.string(),
  items: z.array(onboardingItemSchema),
  startedAt: isoDate,
  completedAt: isoDate.optional(),
  assignedTo: z.string(),
});
export const notificationSchema = z.object({
  id,
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string(),
  description: z.string(),
  timestamp: isoDate,
  read: z.boolean(),
  link: z.string().optional(),
});

// ---------- Assistant ----------
export const chatActionSchema = z.object({
  type: z.enum(['create_task', 'create_draft', 'link_case', 'open_page']),
  label: z.string(),
  payload: z.record(z.string(), z.string()),
});
export const chatContextSchema = z.object({
  clientId: z.string().optional(),
  clientName: z.string().optional(),
  caseId: z.string().optional(),
  alertId: z.string().optional(),
});
export const chatMessageSchema = z.object({
  id,
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  timestamp: isoDate,
  context: chatContextSchema.optional(),
  actions: z.array(chatActionSchema).optional(),
});
export const insightSchema = z.object({
  id,
  type: z.enum(['risk', 'action', 'insight']),
  title: z.string(),
  description: z.string(),
  reasoning: z.string(),
  confidence: z.enum(['high', 'medium', 'low']),
  suggestedAction: z.string().optional(),
  relatedEntityId: z.string().optional(),
  relatedEntityType: z.enum(['case', 'client', 'alert', 'task']).optional(),
  createdAt: isoDate,
});
