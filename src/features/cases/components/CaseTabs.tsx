// The KII case tabs: Meetings, Household, Contract term and Touchpoints.
import { CalendarClock, CalendarDays, FileSignature, Home, Plus, Send, Trash2, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/common/States';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input, Textarea } from '@/components/ui/Input';
import { Pill } from '@/components/ui/Pill';
import { SimpleSelect } from '@/components/ui/Select';
import {
  BILLING_TERMS,
  MEETING_MODES,
  MEETING_TYPES,
  OUTREACH_CHANNELS,
  OUTREACH_FREQUENCIES,
  TOUCHPOINT_TYPES,
} from '@/data/schemas/entities';
import { nextOutreach } from '@/domain/clientDates';
import { annualReviewInfo, clientRenewal, nextCheckInDays, quarterlyGap } from '@/domain/engagement';
import { SERVICE_TIER_LABELS, STEP_OWNER_ROLES, residencyNote } from '@/domain/journeys';
import { useAddCommunication, useAddMeeting, useAddTouchpoint, useUpdateClient } from '@/services/api/mutations';
import type {
  BillingTerm,
  Case,
  Client,
  ContractTerm,
  MeetingMode,
  MeetingType,
  OutreachPlan,
  TouchpointType,
} from '@/types/domain';
import { fromDateInput, shortDate, toDateInput } from '@/utils/format';

const today = () => toDateInput(new Date());

function NoClient({ icon }: { icon: typeof Home }) {
  return (
    <div className="surface">
      <EmptyState icon={icon} title="No client linked" compact />
    </div>
  );
}

function TabBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
      {children}
    </div>
  );
}

/* ---------------------------------- Meetings --------------------------------- */

export function MeetingsTab({ caseItem }: { caseItem: Case }) {
  const addMeeting = useAddMeeting();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<MeetingType>('Status update meeting');
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState<MeetingMode>('Remote');
  const [behalf, setBehalf] = useState<'Myself' | (typeof STEP_OWNER_ROLES)[number]>('Myself');
  const [notes, setNotes] = useState('');
  const meetings = [...(caseItem.meetings ?? [])].sort((a, b) => b.date.getTime() - a.date.getTime());

  const save = () => {
    addMeeting.mutate(
      {
        id: caseItem.id,
        type,
        date: fromDateInput(date),
        mode,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(behalf !== 'Myself' ? { onBehalfOf: behalf } : {}),
      },
      {
        onSuccess: () => {
          toast.success('Meeting logged');
          setNotes('');
          setOpen(false);
        },
      },
    );
  };

  return (
    <div className="surface">
      <TabBar>
        <p className="text-sm text-muted-foreground">{meetings.length} logged</p>
        <Button
          size="sm"
          variant="outline"
          aria-expanded={open}
          onClick={() => {
            setOpen((o) => !o);
          }}
        >
          <Plus aria-hidden /> Log meeting
        </Button>
      </TabBar>
      {open && (
        <div className="grid gap-4 border-b border-border/70 p-4 sm:grid-cols-2">
          <FormField label="Meeting type">
            <SimpleSelect value={type} onValueChange={setType} options={MEETING_TYPES} />
          </FormField>
          <FormField label="Date">
            <Input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
              }}
            />
          </FormField>
          <FormField label="Mode">
            <SimpleSelect value={mode} onValueChange={setMode} options={MEETING_MODES} />
          </FormField>
          <FormField label="Logged for" hint="Choose Advisor or Cyber Expert if they reported it to you.">
            <SimpleSelect value={behalf} onValueChange={setBehalf} options={['Myself', ...STEP_OWNER_ROLES] as const} />
          </FormField>
          <FormField label="Outcome / notes" className="sm:col-span-2">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              placeholder="What was agreed? Keep sensitive details out."
            />
          </FormField>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={save} disabled={!date} loading={addMeeting.isPending}>
              Log meeting
            </Button>
          </div>
        </div>
      )}
      {meetings.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No meetings logged yet"
          description="Schedule the introductory meeting to get started."
          compact
        />
      ) : (
        <ul className="divide-y divide-border/60">
          {meetings.map((m) => (
            <li key={m.id} className="flex items-start gap-3 px-4 py-3">
              <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{m.type}</p>
                <p className="text-xs text-muted-foreground">
                  {shortDate(m.date)} · {m.mode}
                  {m.onBehalfOf && ` · logged on behalf of ${m.onBehalfOf}`}
                </p>
                {m.notes && <p className="mt-1 text-sm">{m.notes}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* --------------------------------- Household --------------------------------- */

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1.5 text-sm font-medium">{children}</dd>
    </div>
  );
}

export function HouseholdTab({ client }: { client: Client | undefined }) {
  if (!client) return <NoClient icon={Home} />;
  return (
    <div className="surface p-5">
      <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label="Household">{client.householdName ?? client.name}</Fact>
        <Fact label="Principal contact">{client.principalContact ?? client.name}</Fact>
        <Fact label="Referring firm / advisor">{client.referringFirm ?? 'Not recorded'}</Fact>
        <Fact label="Region">
          {client.region ?? 'Not recorded'}
          {client.city && ` · ${client.city}`}
        </Fact>
        <Fact label="Service tier">
          {client.serviceTier ? `${client.serviceTier}: ${SERVICE_TIER_LABELS[client.serviceTier]}` : 'Not recorded'}
        </Fact>
        <Fact label="Client type">{client.tier}</Fact>
        <Fact label="VIP / high-profile">{client.vip ? 'Yes' : 'No'}</Fact>
        <Fact label="Engagement agreement">
          <Pill tone={client.agreementSigned ? 'green' : 'amber'}>
            {client.agreementSigned ? 'Signed' : 'Not signed'}
          </Pill>
        </Fact>
      </dl>
      <p className="mt-4 text-xs text-muted-foreground">{residencyNote(client.region)}</p>
      <div className="mt-5 border-t border-border/70 pt-4">
        <h3 className="eyebrow">Household members</h3>
        {(client.members ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No family members recorded.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border/60">
            {(client.members ?? []).map((m, i) => (
              <li key={`${m.name}-${i}`} className="flex items-center gap-3 py-2 text-sm">
                <Users className="size-4 text-muted-foreground" aria-hidden />
                <span className="font-medium">{m.name}</span>
                <span className="text-muted-foreground">{m.relation}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* -------------------------------- Contract term ------------------------------ */

interface Plan {
  title: string;
  frequency: OutreachPlan['frequency'];
  channel: OutreachPlan['channel'];
  startDate: string;
}

export function ContractTab({ client }: { client: Client | undefined }) {
  const updateClient = useUpdateClient();
  const addCommunication = useAddCommunication();
  const [adding, setAdding] = useState(false);
  const [plan, setPlan] = useState<Plan>({
    title: 'Monthly cyber tip',
    frequency: 'Monthly',
    channel: 'Email',
    startDate: today(),
  });
  if (!client) return <NoClient icon={FileSignature} />;

  const contract: ContractTerm = client.contract ?? { renewalNoticeDays: 90, billing: 'Annual' };
  const renewal = clientRenewal(client);
  const outreach = client.outreach ?? [];
  const patch = (updates: Partial<ContractTerm>) => {
    updateClient.mutate({ id: client.id, contract: { ...contract, ...updates } });
  };

  // One- and three-year terms. Changing the length moves the end date.
  const setTerm = (label: '1 year' | '3 years') => {
    const years = label === '3 years' ? 3 : 1;
    const start = contract.engagementDate ?? new Date();
    patch({
      termYears: years,
      engagementDate: start,
      endDate: new Date(start.getFullYear() + years, start.getMonth(), start.getDate()),
    });
  };

  const addPlan = () => {
    const title = plan.title.trim();
    if (!title || !plan.startDate) return;
    updateClient.mutate(
      {
        id: client.id,
        outreach: [
          ...outreach,
          { title, frequency: plan.frequency, channel: plan.channel, startDate: fromDateInput(plan.startDate) },
        ],
      },
      {
        onSuccess: () => {
          toast.success('Outreach scheduled', {
            description: `${title}, ${plan.frequency.toLowerCase()}, until the contract ends.`,
          });
          setAdding(false);
        },
      },
    );
  };

  const markSent = (p: OutreachPlan) => {
    addCommunication.mutate(
      {
        id: client.id,
        channel: p.channel === 'Mailed letter' ? 'Mailed card' : 'Email',
        subject: p.title,
        ...(p.title.toLowerCase().includes('cyber tip') ? { templateName: 'Monthly Cyber Tip' } : {}),
      },
      {
        onSuccess: () =>
          toast.success(`${p.title} recorded as sent`, {
            description: `Saved in ${client.name}'s communication history.`,
          }),
      },
    );
  };

  return (
    <div className="surface">
      <div className="p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Term length">
            <SimpleSelect
              value={contract.termYears === 3 ? '3 years' : '1 year'}
              onValueChange={setTerm}
              options={['1 year', '3 years'] as const}
            />
          </FormField>
          <FormField label="Engagement date">
            <Input
              type="date"
              value={toDateInput(contract.engagementDate)}
              onChange={(e) => {
                const { engagementDate: _drop, ...rest } = contract;
                if (e.target.value) patch({ engagementDate: fromDateInput(e.target.value) });
                else updateClient.mutate({ id: client.id, contract: rest });
              }}
            />
          </FormField>
          <FormField label="End date">
            <Input
              type="date"
              value={toDateInput(contract.endDate)}
              onChange={(e) => {
                const { endDate: _drop, ...rest } = contract;
                if (e.target.value) patch({ endDate: fromDateInput(e.target.value) });
                else updateClient.mutate({ id: client.id, contract: rest });
              }}
            />
          </FormField>
          <FormField label="Billing terms">
            <SimpleSelect<BillingTerm>
              value={contract.billing}
              onValueChange={(v) => {
                patch({ billing: v });
              }}
              options={BILLING_TERMS}
            />
          </FormField>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border/70 pt-4" aria-live="polite">
          <p className="eyebrow">{contract.renewalNoticeDays}-day renewal</p>
          {!renewal ? (
            <span className="text-sm text-muted-foreground">Set an end date to see the renewal window.</span>
          ) : renewal.daysLeft < 0 ? (
            <Pill tone="red">Ended {Math.abs(renewal.daysLeft)} days ago</Pill>
          ) : renewal.windowOpen ? (
            <Pill tone="amber">Renewal due · ends in {renewal.daysLeft} days</Pill>
          ) : (
            <span className="text-sm">
              <Pill tone="green">On track</Pill>{' '}
              <span className="ml-2 text-muted-foreground">Renewal window opens {shortDate(renewal.windowOpens)}</span>
            </span>
          )}
        </div>
      </div>

      <div className="border-t border-border/70">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div>
            <h3 className="text-sm font-semibold">Outreach during the term</h3>
            <p className="text-xs text-muted-foreground">
              Regular messages between renewals, such as a monthly cyber tip.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            aria-expanded={adding}
            onClick={() => {
              setAdding((a) => !a);
            }}
          >
            <Plus aria-hidden /> Schedule outreach
          </Button>
        </div>
        {adding && (
          <div className="grid gap-4 border-t border-border/70 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="What is sent" required>
              <Input
                value={plan.title}
                onChange={(e) => {
                  setPlan((p) => ({ ...p, title: e.target.value }));
                }}
              />
            </FormField>
            <FormField label="How often">
              <SimpleSelect
                value={plan.frequency}
                onValueChange={(v) => {
                  setPlan((p) => ({ ...p, frequency: v }));
                }}
                options={OUTREACH_FREQUENCIES}
              />
            </FormField>
            <FormField label="How">
              <SimpleSelect
                value={plan.channel}
                onValueChange={(v) => {
                  setPlan((p) => ({ ...p, channel: v }));
                }}
                options={OUTREACH_CHANNELS}
              />
            </FormField>
            <FormField label="First send" required>
              <Input
                type="date"
                value={plan.startDate}
                onChange={(e) => {
                  setPlan((p) => ({ ...p, startDate: e.target.value }));
                }}
              />
            </FormField>
            <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setAdding(false);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={addPlan}
                disabled={!plan.title.trim() || !plan.startDate}
                loading={updateClient.isPending}
              >
                Schedule
              </Button>
            </div>
          </div>
        )}
        {outreach.length === 0 ? (
          <p className="border-t border-border/70 px-5 py-4 text-sm text-muted-foreground">
            No outreach scheduled yet.
          </p>
        ) : (
          <ul className="divide-y divide-border/60 border-t border-border/70">
            {outreach.map((p) => {
              const n = nextOutreach(p, contract.endDate);
              const soon = n.daysUntil !== null && n.daysUntil <= 7;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Send className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{p.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.frequency} · {p.channel} · {n.remaining} of {n.total} left in the term
                    </p>
                  </div>
                  {n.next ? (
                    <Pill tone={soon ? 'amber' : 'gray'} dot={soon}>
                      Next {n.daysUntil === 0 ? 'today' : shortDate(n.next)}
                    </Pill>
                  ) : (
                    <Pill tone="gray" dot={false}>
                      Term complete
                    </Pill>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      markSent(p);
                    }}
                  >
                    Mark sent
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${p.title}`}
                    onClick={() => {
                      updateClient.mutate({ id: client.id, outreach: outreach.filter((x) => x.id !== p.id) });
                    }}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="border-t border-border/70 px-5 py-3 text-xs text-muted-foreground">
        The contract term is how long KII is engaged to protect this client: one year or three years. It starts on the
        engagement date and ends on the end date. A renewal reminder appears {contract.renewalNoticeDays} days before it
        ends, and outreach keeps the client in touch in between. Billing terms say how often the client is billed. One
        contract per client; it shows on each of the client&apos;s cases.
      </p>
    </div>
  );
}

/* --------------------------------- Touchpoints ------------------------------- */

export function TouchpointsTab({ client }: { client: Client | undefined }) {
  const addTouchpoint = useAddTouchpoint();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<TouchpointType>('Quarterly touchpoint');
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState<MeetingMode>('Remote');
  const [notes, setNotes] = useState('');
  if (!client) return <NoClient icon={CalendarClock} />;

  const items = [...(client.touchpoints ?? [])].sort((a, b) => b.date.getTime() - a.date.getTime());
  const daysUntil = nextCheckInDays(client);
  const review = annualReviewInfo(client);
  const gap = quarterlyGap(client);

  const save = () => {
    addTouchpoint.mutate(
      { id: client.id, type, date: fromDateInput(date), mode, ...(notes.trim() ? { notes: notes.trim() } : {}) },
      {
        onSuccess: () => {
          toast.success('Touchpoint logged', { description: 'The next one is scheduled from this date.' });
          setNotes('');
          setOpen(false);
        },
      },
    );
  };

  return (
    <div className="surface">
      <TabBar>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>
            <span className="text-muted-foreground">Cadence: </span>
            <span className="font-medium">{client.cadence}</span>
          </span>
          {daysUntil !== null && (
            <Pill tone={daysUntil < 0 ? 'red' : daysUntil <= 7 ? 'amber' : 'green'}>
              {daysUntil < 0 ? `Overdue by ${Math.abs(daysUntil)} days` : `Next due in ${daysUntil} days`}
            </Pill>
          )}
          <Pill tone={review.daysUntil < 0 ? 'red' : review.daysUntil <= 30 ? 'amber' : 'gray'}>
            {review.daysUntil < 0
              ? `Annual review ${-review.daysUntil} days overdue`
              : `Annual review due in ${review.daysUntil} days`}
          </Pill>
        </div>
        <Button
          size="sm"
          variant="outline"
          aria-expanded={open}
          onClick={() => {
            setOpen((o) => !o);
          }}
        >
          <Plus aria-hidden /> Log touchpoint
        </Button>
      </TabBar>
      {gap && (
        <p className="border-b border-border/70 bg-destructive/5 px-4 py-2 text-xs font-medium text-destructive">
          {gap}. Kate asked for a touchpoint at least every quarter.
        </p>
      )}
      {open && (
        <div className="grid gap-4 border-b border-border/70 p-4 sm:grid-cols-3">
          <FormField label="Type">
            <SimpleSelect value={type} onValueChange={setType} options={TOUCHPOINT_TYPES} />
          </FormField>
          <FormField label="Date">
            <Input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
              }}
            />
          </FormField>
          <FormField label="Mode">
            <SimpleSelect value={mode} onValueChange={setMode} options={MEETING_MODES} />
          </FormField>
          <FormField label="Notes" className="sm:col-span-3">
            <Textarea
              rows={2}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              placeholder="Anything to follow up?"
            />
          </FormField>
          <div className="flex justify-end gap-2 sm:col-span-3">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={save} disabled={!date} loading={addTouchpoint.isPending}>
              Log touchpoint
            </Button>
          </div>
        </div>
      )}
      {items.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No touchpoints logged yet"
          description="Log quarterly and annual touchpoints, and the annual meeting, here."
          compact
        />
      ) : (
        <ul className="divide-y divide-border/60">
          {items.map((t) => (
            <li key={t.id} className="flex items-start gap-3 px-4 py-3">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{t.type}</p>
                <p className="text-xs text-muted-foreground">
                  {shortDate(t.date)} · {t.mode}
                </p>
                {t.notes && <p className="mt-1 text-sm">{t.notes}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
