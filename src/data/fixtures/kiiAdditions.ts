// KII additions to the sample data (ported from latest_KII_Prototype/src/data/kiiAdditions.ts):
// journeys, households, contracts, the two sample households from the Srini-team
// prototype, and the reminders Kate asked for on 18 Sep and 21 Oct. All data is fictional.
import type {
  Alert,
  AppNotification,
  BillingTerm,
  Case,
  Client,
  KiiDocument,
  OnboardingChecklist,
  Region,
  ServiceTier,
  Task,
  Template,
} from '@/types/domain';
import { PRE_VICTIM_STEPS } from '@/domain/journeys';
import { CADENCE_DAYS, annualReviewInfo, quarterlyGap, renewalInfo } from '@/domain/engagement';
import { upcomingDates } from '@/domain/clientDates';
import { DAY_MS } from '@/domain/time';

export const KATE = 'Kate Kortsch';

/** Item `i` of a repeating list. */
const cycle = <T>(list: readonly T[], i: number): T => list[i % list.length] as T;

export interface KiiData {
  clients: Client[];
  cases: Case[];
  alerts: Alert[];
  tasks: Task[];
  documents: KiiDocument[];
  templates: Template[];
  onboarding: OnboardingChecklist[];
  notifications: AppNotification[];
}

export function applyKiiAdditions(
  { clients, cases, alerts, tasks, documents, templates, onboarding, notifications }: KiiData,
  now: number,
): void {
  const daysFromNow = (d: number) => new Date(now + d * DAY_MS);
  // The two sample households from the Srini-team prototype.
  clients.push(
    {
      id: 'client-w',
      name: 'James Whitfield',
      tier: 'Ultra-HNW',
      sensitivityLevel: 'High',
      status: 'Active',
      preferredContact: 'Phone',
      cadence: 'Quarterly',
      email: 'j•••@email.com',
      phone: '•••-•••-4410',
      createdAt: daysFromNow(-120),
      lastContactDate: daysFromNow(-88),
      notes: 'Pre-Victim Onboarding. Long-standing client relationship.',
      householdName: 'Whitfield household',
      principalContact: 'James Whitfield',
      region: 'United States',
      city: 'Greenwich, CT',
      serviceTier: 'Tier I',
      vip: true,
      referringFirm: 'Ashcombe Wealth Partners',
      agreementSigned: true,
      members: [
        { name: 'James Whitfield', relation: 'Principal' },
        { name: 'Spouse', relation: 'Spouse' },
        { name: 'Dependent', relation: 'Child' },
      ],
      contract: {
        engagementDate: daysFromNow(-305),
        endDate: daysFromNow(60),
        renewalNoticeDays: 90,
        billing: 'Annual',
      },
    },
    {
      id: 'client-r',
      name: 'Elena Reyes',
      tier: 'Ultra-HNW',
      sensitivityLevel: 'Critical',
      status: 'Active',
      preferredContact: 'Secure Email',
      cadence: 'Weekly',
      email: 'r•••@email.com',
      phone: '•••-•••-7702',
      createdAt: daysFromNow(-125),
      lastContactDate: daysFromNow(-3),
      notes: 'Identity Theft Remediation in progress.',
      householdName: 'Reyes household',
      principalContact: 'Elena Reyes',
      region: 'United States',
      city: 'Miami, FL',
      serviceTier: 'Tier II',
      vip: false,
      referringFirm: 'Harlow Private Bank',
      agreementSigned: true,
      members: [
        { name: 'Elena Reyes', relation: 'Principal' },
        { name: 'Spouse', relation: 'Spouse' },
      ],
      contract: {
        engagementDate: daysFromNow(-125),
        endDate: daysFromNow(240),
        renewalNoticeDays: 90,
        billing: 'Up front',
      },
    },
  );

  cases.unshift(
    {
      id: 'case-r',
      clientId: 'client-r',
      clientName: 'Elena Reyes',
      incidentType: 'Identity Theft',
      status: 'Open',
      severity: 'High',
      slaDeadline: new Date(now + 6 * 3_600_000),
      slaRisk: 'risk',
      owner: KATE,
      collaborators: ['Marcus Johnson'],
      createdAt: daysFromNow(-125),
      updatedAt: daysFromNow(-1),
      summary:
        'Mid-remediation: weekly case review under way. Two of three credit bureau disputes closed. Recovery has passed the 200-hour benchmark.',
      journey: 'Identity Theft',
      step: 8,
      hoursUsed: 236,
      meetings: [
        {
          id: 'm-r-1',
          date: daysFromNow(-124),
          type: 'Introductory meeting',
          mode: 'In-person',
          notes: 'Introductory meeting completed.',
          onBehalfOf: 'Advisor',
        },
        {
          id: 'm-r-2',
          date: daysFromNow(-110),
          type: 'Remediation engagement meeting',
          mode: 'Remote',
          notes: 'Remediation engagement meeting held; recovery process began.',
        },
        {
          id: 'm-r-3',
          date: daysFromNow(-2),
          type: 'Weekly case review',
          mode: 'Remote',
          notes: 'Two of three credit bureau disputes closed. IC3 report still outstanding.',
        },
      ],
      timeline: [
        {
          id: 't-r-1',
          timestamp: daysFromNow(-125),
          type: 'note',
          description: 'Case opened on Identity Theft Remediation, Step 1',
          user: KATE,
        },
        {
          id: 't-r-2',
          timestamp: daysFromNow(-20),
          type: 'status_change',
          description: 'Step 7 complete. Now on Step 8: Ongoing Case Review',
          user: KATE,
        },
        {
          id: 't-r-3',
          timestamp: daysFromNow(-2),
          type: 'communication',
          description: 'Weekly case review logged',
          user: KATE,
        },
      ],
    },
    {
      id: 'case-w',
      clientId: 'client-w',
      clientName: 'James Whitfield',
      incidentType: 'No incident',
      status: 'Monitoring',
      severity: 'Low',
      slaRisk: 'safe',
      owner: KATE,
      collaborators: ['Marcus Johnson'],
      createdAt: daysFromNow(-120),
      updatedAt: daysFromNow(-4),
      summary: 'Pre-Victim Onboarding: program activation and ongoing monitoring. PII Monitoring activated.',
      journey: 'Pre-Victim',
      step: 3,
      meetings: [
        {
          id: 'm-w-1',
          date: daysFromNow(-118),
          type: 'Introductory meeting',
          mode: 'In-person',
          notes: 'Engagement terms, timeline and value proposition discussed with James Whitfield.',
          onBehalfOf: 'Advisor',
        },
        {
          id: 'm-w-2',
          date: daysFromNow(-100),
          type: 'Engagement meeting',
          mode: 'Remote',
          notes: 'Engagement meeting completed; PII Monitoring activated.',
          onBehalfOf: 'Cyber Expert',
        },
      ],
      timeline: [
        {
          id: 't-w-1',
          timestamp: daysFromNow(-120),
          type: 'note',
          description: 'Case opened on Pre-Victim Onboarding, Step 1',
          user: KATE,
        },
        {
          id: 't-w-2',
          timestamp: daysFromNow(-100),
          type: 'status_change',
          description: 'Step 2 complete. Now on Step 3: Program Activation',
          user: KATE,
        },
      ],
    },
  );

  alerts.unshift({
    id: 'alert-w',
    receivedAt: new Date(now - 2 * 3_600_000),
    source: 'Equifax',
    type: 'Identity',
    severity: 'High',
    confidence: 'High',
    clientId: 'client-w',
    clientName: 'James Whitfield',
    caseId: 'case-w',
    status: 'Triaged',
    title: 'New credit account opened in client name',
    description: 'Equifax reports a new credit account that the client does not recognise.',
    aiSuggestion:
      'Confirm with the client by phone. If they did not open the account, escalate the case to Identity Theft Remediation.',
  });

  documents.push(
    {
      id: 'doc-r-1',
      clientId: 'client-r',
      caseId: 'case-r',
      type: 'LPOA',
      status: 'Verified',
      name: 'Limited Power of Attorney (LPOA)',
      requestedAt: daysFromNow(-122),
      receivedAt: daysFromNow(-118),
    },
    {
      id: 'doc-r-2',
      clientId: 'client-r',
      caseId: 'case-r',
      type: 'Police Report',
      status: 'Received',
      name: 'Police report',
      requestedAt: daysFromNow(-122),
      receivedAt: daysFromNow(-100),
    },
    {
      id: 'doc-r-3',
      clientId: 'client-r',
      caseId: 'case-r',
      type: 'FTC Report',
      status: 'Received',
      name: 'FTC identity theft report',
      requestedAt: daysFromNow(-122),
      receivedAt: daysFromNow(-95),
    },
    {
      id: 'doc-r-4',
      clientId: 'client-r',
      caseId: 'case-r',
      type: 'IC3 Report',
      status: 'Requested',
      name: 'IC3 report',
      requestedAt: daysFromNow(-30),
    },
    {
      id: 'doc-w-1',
      clientId: 'client-w',
      caseId: 'case-w',
      type: 'Engagement Agreement',
      status: 'Verified',
      name: 'Engagement agreement',
      requestedAt: daysFromNow(-119),
      receivedAt: daysFromNow(-117),
    },
    {
      id: 'doc-w-2',
      clientId: 'client-w',
      caseId: 'case-w',
      type: 'Intake Form',
      status: 'Received',
      name: 'KYC / intake form',
      requestedAt: daysFromNow(-119),
      receivedAt: daysFromNow(-110),
    },
  );

  tasks.unshift({
    id: 'task-r-1',
    title: 'Request outstanding IC3 report from client',
    priority: 'High',
    status: 'Todo',
    dueDate: daysFromNow(1),
    owner: KATE,
    clientId: 'client-r',
    clientName: 'Elena Reyes',
    caseId: 'case-r',
    createdAt: daysFromNow(-2),
    aging: 2,
  });

  // Household, intake and contract details for the original sample clients.
  const referrers = ['Ashcombe Wealth Partners', 'Harlow Private Bank'];
  const regionCycle: Region[] = [
    'United States',
    'United States',
    'Canada',
    'United States',
    'European Union',
    'United States',
  ];
  const tierCycle: ServiceTier[] = ['Tier I', 'Tier II', 'Tier I', 'Tier III', 'Tier I', 'Tier II'];
  const contractEndDays = [45, 320, 75, 210, 300, 20, 150, 250, 88, 260, 340, 130];
  // Sample contracts run for one year, so billing is annual (a few are paid up front).
  const billingCycle: BillingTerm[] = ['Annual', 'Annual', 'Annual', 'Up front'];
  clients.forEach((c, i) => {
    if (!c.householdName) {
      c.householdName = `${c.name.split(' ').pop()} household`;
      c.principalContact = c.name;
      c.region = cycle(regionCycle, i);
      c.serviceTier = cycle(tierCycle, i);
      c.vip = c.sensitivityLevel === 'Critical';
      c.referringFirm = cycle(referrers, i);
      c.agreementSigned = c.status !== 'Onboarding';
      c.members = [
        { name: c.name, relation: 'Principal' },
        { name: 'Spouse', relation: 'Spouse' },
        ...(i % 2 ? [{ name: 'Dependent', relation: 'Child' }] : []),
      ];
      c.contract = {
        engagementDate: daysFromNow(cycle(contractEndDays, i) - 365),
        endDate: daysFromNow(cycle(contractEndDays, i)),
        renewalNoticeDays: 90,
        billing: cycle(billingCycle, i),
      };
    }
    {
      c.touchpoints ??= c.lastContactDate
        ? [
            {
              id: `tp-${c.id}-1`,
              date: c.lastContactDate,
              type: 'Quarterly touchpoint',
              mode: i % 2 ? 'Remote' : 'In-person',
              notes: 'Routine check-in. No concerns raised.',
            },
          ]
        : [];
    }
  });

  // Annual reviews: give each active client a past review so some are due soon and one is overdue.
  const reviewDaysAgo = [340, 120, 372, 200, 60, 350, 150, 250, 90, 300, 30, 180, 345, 210];
  clients.forEach((c, i) => {
    if (c.status !== 'Active') return;
    c.touchpoints = [
      ...(c.touchpoints ?? []),
      {
        id: `tp-${c.id}-ar`,
        date: daysFromNow(-cycle(reviewDaysAgo, i)),
        type: 'Annual review',
        mode: 'In-person',
        notes: 'Annual review held. Coverage and contacts confirmed.',
      },
    ];
  });

  // One client has gone more than a quarter without contact, to show the quarterly-minimum warning.
  const lapsed = clients.find((c) => c.id === 'client-11');
  if (lapsed) {
    lapsed.lastContactDate = daysFromNow(-97);
    lapsed.cadence = 'Quarterly';
    lapsed.touchpoints = (lapsed.touchpoints ?? []).map((t) =>
      t.type === 'Quarterly touchpoint' ? { ...t, date: daysFromNow(-97) } : t,
    );
  }

  // 21 Oct: personal dates, outreach during the term, three-year terms and earlier messages.
  // A few birthdays and anniversaries fall inside the 14-day reminder window on purpose.
  const dobDaysAhead = [6, 40, 120, 11, 200, 3, 75, 260, 160, 300, 21, 90, 9, 230];
  const dobYears = [1961, 1974, 1980, 1958, 1983, 1969, 1977, 1965, 1972, 1986, 1963, 1979, 1970, 1968];
  const anniversaryDaysAhead = [12, 45, 150, 220, 33];
  clients.forEach((c, i) => {
    const birthday = daysFromNow(cycle(dobDaysAhead, i));
    c.dateOfBirth = new Date(cycle(dobYears, i), birthday.getMonth(), birthday.getDate());
    if (i % 3 === 0) {
      const a = daysFromNow(cycle(anniversaryDaysAhead, i / 3));
      c.importantDates = [
        { id: `date-${c.id}-1`, label: 'Wedding anniversary', date: new Date(1990 + i, a.getMonth(), a.getDate()) },
      ];
    }
    if (c.contract) {
      // Every fourth contract is a three-year term; the rest run for one year.
      const years = i % 4 === 1 ? 3 : 1;
      c.contract.termYears = years;
      if (years === 3 && c.contract.endDate)
        c.contract.engagementDate = new Date(new Date(c.contract.endDate).getTime() - 3 * 365 * DAY_MS);
      if (c.status === 'Active' && c.contract.engagementDate) {
        const start = new Date(c.contract.engagementDate);
        c.outreach = [
          {
            id: `out-${c.id}-1`,
            title: 'Monthly cyber tip',
            frequency: 'Monthly',
            channel: 'Email',
            startDate: new Date(start.getFullYear(), start.getMonth() + 1, start.getDate()),
          },
        ];
      }
    }
  });
  const history: Record<string, Client['communications']> = {
    'client-2': [
      {
        id: 'msg-c2-1',
        date: daysFromNow(-12),
        channel: 'Email',
        subject: 'About the Identity alert from Equifax',
        body: 'Equifax sent you an alert about a credit inquiry. We have reviewed it, and no action is required from you.',
        sentBy: KATE,
        templateName: 'No Action Required',
        alertType: 'Identity',
        alertTitle: 'Credit inquiry notification',
        outcome: 'No action required',
      },
    ],
    'client-1': [
      {
        id: 'msg-c1-1',
        date: daysFromNow(-20),
        channel: 'Email',
        subject: 'Your monthly cyber tip from KII',
        body: 'This month: check your credit report once a quarter, and freeze your credit when you are not applying for new accounts.',
        sentBy: KATE,
        templateName: 'Monthly Cyber Tip',
      },
    ],
    'client-6': [
      { id: 'msg-c6-1', date: daysFromNow(-362), channel: 'Mailed card', subject: 'Birthday card', sentBy: KATE },
      {
        id: 'msg-c6-2',
        date: daysFromNow(-30),
        channel: 'Email',
        subject: 'About the Dark Web alert from Equifax',
        body: 'Equifax sent you an alert about an email address found in a breach list. We have reviewed it and reset the affected account with you.',
        sentBy: KATE,
        templateName: 'Alert Update: Action Taken',
        alertType: 'Dark Web',
        alertTitle: 'Email address found in breach list',
        outcome: 'Action taken',
      },
    ],
  };
  clients.forEach((c) => {
    if (history[c.id]) c.communications = history[c.id];
  });

  // Put every original case on a journey. Kate runs every case; the others are step owners.
  const itHours = [165, 60, 110, 20, 185, 48, 150];
  const itSteps = [5, 3, 6, 2, 7, 4, 5];
  const pvSteps = [4, 5, 4, 3];
  let itIdx = 0;
  let pvIdx = 0;
  cases.forEach((c) => {
    c.owner = KATE;
    if (c.journey) return;
    const preVictim = c.incidentType === 'Dark Web Exposure' || c.status === 'Monitoring';
    if (preVictim) {
      c.journey = 'Pre-Victim';
      c.step = cycle(pvSteps, pvIdx++);
    } else {
      c.journey = 'Identity Theft';
      c.step = c.status === 'Closed' ? 10 : cycle(itSteps, itIdx);
      c.hoursUsed = c.status === 'Closed' ? 172 : cycle(itHours, itIdx);
      itIdx++;
    }
    c.meetings = [
      {
        id: `m-${c.id}-1`,
        date: c.createdAt,
        type: 'Introductory meeting',
        mode: 'In-person',
        notes: 'Introductory meeting completed; engagement terms discussed.',
        onBehalfOf: 'Advisor',
      },
    ];
  });

  // Onboarding follows the 5-step Pre-Victim process.
  onboarding.forEach((o, idx) => {
    const onStep = idx === 0 ? 3 : 2;
    o.assignedTo = KATE;
    o.items = PRE_VICTIM_STEPS.map((s) => ({
      id: `${o.id}-step-${s.n}`,
      title: `Step ${s.n}: ${s.name}`,
      completed: s.n < onStep,
      completedAt: s.n < onStep ? o.startedAt : undefined,
      notes: s.owner,
    }));
  });

  // Notifications for the things Kate asked to be told about: new alerts, renewals, touchpoints, annual reviews.
  const kiiNotifications: AppNotification[] = [
    {
      id: 'notif-kii-alert',
      type: 'new_alert',
      title: 'New Equifax alert',
      description: 'James Whitfield: new credit account opened in client name',
      timestamp: new Date(now - 2 * 3_600_000),
      read: false,
      link: '/alerts?open=alert-w',
    },
  ];
  clients
    .map((c) => ({ c, r: renewalInfo(c.contract?.endDate, c.contract?.renewalNoticeDays ?? 90, now) }))
    .flatMap(({ c, r }) => (r && r.daysLeft <= 30 && c.status !== 'Dormant' ? [{ c, r }] : []))
    .sort((a, b) => a.r.daysLeft - b.r.daysLeft)
    .slice(0, 2)
    .forEach(({ c, r }) =>
      kiiNotifications.push({
        id: `notif-kii-renew-${c.id}`,
        type: 'reminder',
        title: 'Contract renewal due',
        description: `${c.householdName ?? c.name}: contract ends in ${r.daysLeft} days`,
        timestamp: new Date(now - 5 * 3_600_000),
        read: false,
        link: `/clients?focus=${c.id}`,
      }),
    );
  clients
    .filter((c) => quarterlyGap(c, now))
    .slice(0, 1)
    .forEach((c) =>
      kiiNotifications.push({
        id: `notif-kii-gap-${c.id}`,
        type: 'reminder',
        title: 'Touchpoint overdue',
        description: `${c.householdName ?? c.name}: ${quarterlyGap(c, now) ?? ''}`,
        timestamp: new Date(now - 6 * 3_600_000),
        read: false,
        link: `/clients?focus=${c.id}`,
      }),
    );
  clients
    .filter((c) => c.status === 'Active' && !quarterlyGap(c, now))
    .flatMap((c) =>
      c.lastContactDate
        ? [{ c, d: Math.ceil((c.lastContactDate.getTime() + CADENCE_DAYS[c.cadence] * DAY_MS - now) / DAY_MS) }]
        : [],
    )
    .filter((x) => x.d <= 3)
    .sort((a, b) => a.d - b.d)
    .slice(0, 1)
    .forEach(({ c, d }) =>
      kiiNotifications.push({
        id: `notif-kii-tp-${c.id}`,
        type: 'reminder',
        title: 'Touchpoint due',
        description: `${c.householdName ?? c.name}: ${c.cadence.toLowerCase()} touchpoint ${d < 0 ? `${-d} days late` : d === 0 ? 'due today' : `due in ${d} days`}`,
        timestamp: new Date(now - 7 * 3_600_000),
        read: false,
        link: `/clients?focus=${c.id}`,
      }),
    );
  clients
    .filter((c) => c.status === 'Active')
    .map((c) => ({ c, a: annualReviewInfo(c, now) }))
    .filter((x) => x.a.daysUntil <= 30)
    .sort((a, b) => a.a.daysUntil - b.a.daysUntil)
    .slice(0, 1)
    .forEach(({ c, a }) =>
      kiiNotifications.push({
        id: `notif-kii-ar-${c.id}`,
        type: 'reminder',
        title: 'Annual review due',
        description: `${c.householdName ?? c.name}: annual review ${a.daysUntil < 0 ? `${-a.daysUntil} days overdue` : `due in ${a.daysUntil} days`}`,
        timestamp: new Date(now - 8 * 3_600_000),
        read: false,
        link: `/clients?focus=${c.id}`,
      }),
    );
  upcomingDates(clients, 7, now)
    .slice(0, 1)
    .forEach((u) =>
      kiiNotifications.push({
        id: `notif-kii-date-${u.key}`,
        type: 'reminder',
        title: `${u.label} coming up`,
        description: `${u.client.name}: ${u.label.toLowerCase()} in ${u.daysUntil} days. Send a card or an e-greeting.`,
        timestamp: new Date(now - 9 * 3_600_000),
        read: false,
        link: `/clients?focus=${u.client.id}`,
      }),
    );
  notifications.unshift(...kiiNotifications);

  templates.push(
    {
      id: 'template-kii-3',
      name: 'No Action Required',
      type: 'Alert Outcome',
      subject: 'About the {{alertType}} alert from Equifax',
      content:
        'Dear {{clientName}},\n\nEquifax sent you an alert: "{{alertTitle}}". We have reviewed it, and no action is required from you.\n\nWe will keep monitoring and will contact you straight away if anything changes.\n\nBest regards,\n{{consultantName}}',
      variables: ['clientName', 'alertType', 'alertTitle', 'consultantName'],
      toneNotes: 'Calm and reassuring. Send after reviewing an alert that needs nothing from the client.',
      createdAt: daysFromNow(-5),
      updatedAt: daysFromNow(-5),
    },
    {
      id: 'template-kii-4',
      name: 'Alert Update: Action Taken',
      type: 'Alert Outcome',
      subject: 'Update on the {{alertType}} alert from Equifax',
      content:
        'Dear {{clientName}},\n\nEquifax sent you an alert: "{{alertTitle}}". We have reviewed it and taken this action: {{actionTaken}}.\n\nThere is nothing more you need to do. We will keep you informed.\n\nBest regards,\n{{consultantName}}',
      variables: ['clientName', 'alertType', 'alertTitle', 'actionTaken', 'consultantName'],
      toneNotes: 'Factual and reassuring. Say exactly what was done.',
      createdAt: daysFromNow(-5),
      updatedAt: daysFromNow(-5),
    },
    {
      id: 'template-kii-5',
      name: 'Monthly Cyber Tip',
      type: 'Cyber Tip',
      subject: 'Your monthly cyber tip from KII',
      content:
        'Dear {{clientName}},\n\nThis month: {{tip}}\n\nIf you have any questions, just reply to this message.\n\nBest regards,\n{{consultantName}}',
      variables: ['clientName', 'tip', 'consultantName'],
      toneNotes: 'Short and practical. One tip per message.',
      createdAt: daysFromNow(-5),
      updatedAt: daysFromNow(-5),
    },
    {
      id: 'template-kii-6',
      name: 'Celebration Greeting',
      type: 'Greeting',
      subject: 'Warm wishes from KII',
      content:
        'Dear {{clientName}},\n\nEveryone at KII wishes you a wonderful {{occasion}}.\n\nWith warm regards,\n{{consultantName}}',
      variables: ['clientName', 'occasion', 'consultantName'],
      toneNotes: 'Personal and warm. For birthdays and anniversaries.',
      createdAt: daysFromNow(-5),
      updatedAt: daysFromNow(-5),
    },
    {
      id: 'template-kii-1',
      name: 'Quarterly Touchpoint',
      type: 'No-News Check-in',
      subject: 'Your quarterly check-in with KII',
      content:
        'Dear {{clientName}},\n\nIt is time for our quarterly check-in. There is nothing urgent to report. I would like to review your monitoring with you and answer any questions.\n\nWould {{proposedDate}} suit you?\n\nBest regards,\n{{consultantName}}',
      variables: ['clientName', 'proposedDate', 'consultantName'],
      toneNotes: 'Warm, brief, no alarm',
      createdAt: daysFromNow(-10),
      updatedAt: daysFromNow(-10),
    },
    {
      id: 'template-kii-2',
      name: 'Contract Renewal Reminder',
      type: 'Custom',
      subject: 'Your KII engagement renews on {{endDate}}',
      content:
        'Dear {{clientName}},\n\nYour engagement with KII runs until {{endDate}}. I would like to arrange a short conversation about renewing your protection.\n\nBest regards,\n{{consultantName}}',
      variables: ['clientName', 'endDate', 'consultantName'],
      toneNotes: 'Professional, no pressure',
      createdAt: daysFromNow(-10),
      updatedAt: daysFromNow(-10),
    },
  );
}
