// Ask Atlas: canned replies used while there is no AI backend. The default
// reply is built from live numbers so it never contradicts the dashboard.
import type { ChatAction } from '@/types/domain';

export const STARTER_PROMPTS = [
  { label: '60-second walkthrough', prompt: 'Give me a 60-second walkthrough of KII Case Management' },
  { label: 'Alert to case flow', prompt: 'Show how an alert becomes a case' },
  { label: 'Handoff summary', prompt: 'Show a handoff summary for an active case' },
  { label: 'Demo status update', prompt: 'Generate a safe demo status update draft for Margaret Ellison' },
] as const;

export const CANNED_REPLIES = {
  walkthrough: `Welcome to KII Case Management! Here's your 60-second tour:

**Control Center** - Your daily command post showing priority cases, SLA risks, and pending tasks.

**Alerts Inbox** - Where vendor alerts, email forwards, and manual entries are triaged. Link alerts to clients and create cases.

**Cases** - Track incidents from open to close with timelines, tasks, and communications.

**AI Chat (you're here!)** - Ask questions, get triage suggestions, and draft communications.

Key workflows:
1. Alert → Triage → Link to Client → Create Case → Assign Tasks
2. Use templates for consistent communications
3. Check Control Center daily for what needs attention`,

  alertCase: `Here's how an alert becomes a case:

1. **Alert Received** - Vendor uploads data or you forward an email to the secure inbox
2. **Triage** - Review alert details, AI suggests severity and next steps
3. **Link to Client** - Match the alert to an existing client (or create new)
4. **Create Case** - Click "Create Case" to start incident tracking
5. **Auto-generate Tasks** - Common tasks are suggested based on incident type
6. **Timeline Begins** - All actions logged for audit trail

Would you like me to create a demo case from one of the current alerts?`,

  handoff: `**Handoff Summary for Case #case-1**

**Client:** Margaret Ellison (Ultra-HNW, Critical Sensitivity)
**Incident:** Identity Theft - Multiple fraudulent accounts
**Status:** Open | High Severity | SLA Warning

**Recent Activity:**
- Credit bureaus contacted (in progress)
- Police report requested (blocked - awaiting case number)
- LPOA verified and on file

**Pending Tasks:**
- Follow up with credit bureaus (due today)
- Coordinate with external counsel
- Request police report copy

**Key Contacts:**
- Primary consultant: Sarah Chen
- External counsel: Pending assignment

**Next Critical Action:** Verify credit freeze implementation`,

  statusUpdate: `**Draft Status Update for Margaret Ellison**

Subject: Weekly Status Update - Identity Protection Case

---

Dear Margaret Ellison,

I wanted to provide you with your weekly status update on our ongoing work.

**Progress This Week:**
- Initiated credit freezes with all three major bureaus
- Contacted financial institutions regarding fraudulent accounts
- Began coordination with law enforcement

**Currently In Progress:**
- Awaiting confirmation of credit freeze implementation
- Police report request submitted, pending case number
- Monitoring dark web for additional exposure

**Next Steps:**
- Complete credit bureau verification
- Schedule follow-up call for Thursday
- Review insurance claim options

Please let me know if you have any questions or concerns.

Best regards,
[Your Name]

---
DRAFT ONLY - Review before sending outside the system`,
} as const;

export interface LiveNumbers {
  untriaged: number;
  overdue: number;
  slaRisk: number;
}

export function defaultReply(n: LiveNumbers): string {
  const s = (x: number) => (x === 1 ? '' : 's');
  return `Here's where things stand right now:

- **${n.slaRisk}** case${s(n.slaRisk)} at SLA risk
- **${n.untriaged}** alert${s(n.untriaged)} waiting for triage
- **${n.overdue}** overdue task${s(n.overdue)}

I can draft a status update, summarize a case for handoff, or walk through how an alert becomes a case. Attach a client or case for more specific answers.`;
}

/** Pick a canned reply by keyword, in the same order the prototype checked them. */
export function cannedReply(text: string, numbers: LiveNumbers): { content: string; actions: ChatAction[] } {
  const q = text.toLowerCase();
  if (q.includes('walkthrough') || q.includes('tour'))
    return {
      content: CANNED_REPLIES.walkthrough,
      actions: [{ type: 'open_page', label: 'Open Control Center', payload: { path: '/control-center' } }],
    };
  if (q.includes('alert') && (q.includes('case') || q.includes('becomes')))
    return {
      content: CANNED_REPLIES.alertCase,
      actions: [{ type: 'open_page', label: 'Go to Alerts', payload: { path: '/alerts' } }],
    };
  if (q.includes('handoff') || q.includes('summary'))
    return {
      content: CANNED_REPLIES.handoff,
      actions: [{ type: 'open_page', label: 'Open case', payload: { path: '/cases/case-1' } }],
    };
  if (q.includes('draft') || q.includes('status update'))
    return {
      content: CANNED_REPLIES.statusUpdate,
      actions: [{ type: 'create_draft', label: 'Save as draft', payload: { clientId: 'client-1' } }],
    };
  return { content: defaultReply(numbers), actions: [] };
}

/** Audit text for a chat query, truncated to 60 characters. */
export const queryAuditDetails = (text: string): string =>
  `Query: "${text.length > 60 ? `${text.slice(0, 60)}…` : text}"`;
