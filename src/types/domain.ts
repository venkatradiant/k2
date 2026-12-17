/** Domain types, inferred from the data contracts in src/data/schemas. */
import type { z } from 'zod';
import type * as s from '@/data/schemas/entities';

export type User = z.infer<typeof s.userSchema>;
export type UserRole = User['role'];

export type Client = z.infer<typeof s.clientSchema>;
export type ClientTier = Client['tier'];
export type ClientStatus = Client['status'];
export type SensitivityLevel = Client['sensitivityLevel'];
export type ContactCadence = Client['cadence'];
export type Region = (typeof s.REGIONS)[number];
export type ServiceTier = (typeof s.SERVICE_TIERS)[number];
export type HouseholdMember = z.infer<typeof s.householdMemberSchema>;
export type ContractTerm = z.infer<typeof s.contractTermSchema>;
export type BillingTerm = ContractTerm['billing'];
export type ImportantDate = z.infer<typeof s.importantDateSchema>;
export type OutreachPlan = z.infer<typeof s.outreachPlanSchema>;
export type OutreachFrequency = OutreachPlan['frequency'];
export type Communication = z.infer<typeof s.communicationSchema>;
export type CommunicationChannel = Communication['channel'];
export type AlertOutcome = (typeof s.ALERT_OUTCOMES)[number];
export type Touchpoint = z.infer<typeof s.touchpointSchema>;
export type TouchpointType = Touchpoint['type'];
export type MeetingMode = Touchpoint['mode'];

export type Case = z.infer<typeof s.caseSchema>;
export type CaseStatus = Case['status'];
export type Severity = Case['severity'];
export type SlaRisk = Case['slaRisk'];
export type IncidentType = Case['incidentType'];
export type Journey = (typeof s.JOURNEYS)[number];
export type TimelineEvent = z.infer<typeof s.timelineEventSchema>;
export type Meeting = z.infer<typeof s.meetingSchema>;
export type MeetingType = Meeting['type'];
export type CaseConversion = z.infer<typeof s.caseConversionSchema>;
export type ConversionSource = CaseConversion['source'];

export type Alert = z.infer<typeof s.alertSchema>;
export type AlertSource = Alert['source'];
export type AlertType = Alert['type'];
export type AlertStatus = Alert['status'];
export type ConfidenceLevel = Alert['confidence'];

export type Task = z.infer<typeof s.taskSchema>;
export type TaskPriority = Task['priority'];
export type TaskStatus = Task['status'];

export type KiiDocument = z.infer<typeof s.documentSchema>;
export type DocumentType = KiiDocument['type'];
export type DocumentStatus = KiiDocument['status'];

export type Template = z.infer<typeof s.templateSchema>;
export type DraftType = Template['type'];
export type DraftMessage = z.infer<typeof s.draftSchema>;

export type Connector = z.infer<typeof s.connectorSchema>;
export type AuditLogEntry = z.infer<typeof s.auditLogEntrySchema>;
export type OnboardingChecklist = z.infer<typeof s.onboardingChecklistSchema>;
export type OnboardingItem = z.infer<typeof s.onboardingItemSchema>;
export type AppNotification = z.infer<typeof s.notificationSchema>;

export type ChatAction = z.infer<typeof s.chatActionSchema>;
export type ChatContext = z.infer<typeof s.chatContextSchema>;
export type ChatMessage = z.infer<typeof s.chatMessageSchema>;
export type Insight = z.infer<typeof s.insightSchema>;
