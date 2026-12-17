// Personal dates with reminders, and the client's communication history.
import { Cake, CalendarHeart, Gift, Mail, MailOpen, Phone, Plus, Send, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { Pill, type Tone } from '@/components/ui/Pill';
import { DATE_REMINDER_DAYS, inDaysLabel, nextOccurrence } from '@/domain/clientDates';
import { DAY_MS } from '@/domain/time';
import { useAddCommunication, useUpdateClient } from '@/services/api/mutations';
import type { AlertOutcome, Client, CommunicationChannel } from '@/types/domain';
import { dayMonth, fromDateInput, shortDate, toDateInput } from '@/utils/format';

/** A greeting counts as sent if it was recorded in the last 60 days. */
const RECENT_GREETING_DAYS = 60;

function DateRow({
  client,
  label,
  date,
  onRemove,
}: {
  client: Client;
  label: string;
  date: Date;
  onRemove?: () => void;
}) {
  const addCommunication = useAddCommunication();
  const o = nextOccurrence(date);
  const soon = o.daysUntil <= DATE_REMINDER_DAYS;
  const subject = `${label} greeting`;
  const sent = (client.communications ?? []).find(
    (m) => m.subject === subject && Date.now() - m.date.getTime() < RECENT_GREETING_DAYS * DAY_MS,
  );
  const mark = (channel: CommunicationChannel) => {
    addCommunication.mutate(
      { id: client.id, channel, subject },
      {
        onSuccess: () =>
          toast.success(channel === 'Mailed card' ? 'Card recorded as mailed' : 'E-greeting recorded as sent', {
            description: `Saved in ${client.name}'s communication history.`,
          }),
      },
    );
  };
  const Icon = label === 'Birthday' ? Cake : CalendarHeart;
  return (
    <li className="px-4 py-3">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">
            {dayMonth(date)}
            {label === 'Birthday' ? ` · turns ${o.years}` : ''}
          </p>
        </div>
        <Pill tone={soon ? 'amber' : 'gray'} dot={soon}>
          {soon ? `Coming up ${inDaysLabel(o.daysUntil)}` : `Next ${shortDate(o.next)}`}
        </Pill>
        {onRemove && (
          <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${label}`}>
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>
      {soon && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-7">
          {sent ? (
            <Pill tone="green">
              {sent.channel === 'Mailed card' ? 'Card mailed' : 'E-greeting sent'} {shortDate(sent.date)}
            </Pill>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={addCommunication.isPending}
                onClick={() => {
                  mark('Mailed card');
                }}
              >
                <Gift aria-hidden /> Card mailed
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={addCommunication.isPending}
                onClick={() => {
                  mark('E-greeting');
                }}
              >
                <Send aria-hidden /> E-greeting sent
              </Button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export function ClientDates({ client }: { client: Client }) {
  const updateClient = useUpdateClient();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('Wedding anniversary');
  const [date, setDate] = useState('');
  const others = client.importantDates ?? [];

  const add = () => {
    const trimmed = label.trim();
    if (!trimmed || !date) return;
    updateClient.mutate(
      { id: client.id, importantDates: [...others, { label: trimmed, date: fromDateInput(date) }] },
      {
        onSuccess: () => {
          toast.success(`${trimmed} added`, { description: `A reminder appears ${DATE_REMINDER_DAYS} days before.` });
          setAdding(false);
          setDate('');
        },
      },
    );
  };

  return (
    <section aria-labelledby={`dates-${client.id}`} className="rounded-lg border">
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-2.5">
        <h3 id={`dates-${client.id}`} className="eyebrow">
          Important dates
        </h3>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={adding}
          onClick={() => {
            setAdding((a) => !a);
          }}
        >
          <Plus aria-hidden /> Add date
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-3 border-b border-border/70 px-4 py-3">
        <FormField label="Date of birth" className="w-44">
          <Input
            type="date"
            value={toDateInput(client.dateOfBirth)}
            onChange={(e) => {
              updateClient.mutate({
                id: client.id,
                dateOfBirth: e.target.value ? fromDateInput(e.target.value) : null,
              });
            }}
          />
        </FormField>
        <p className="pb-2 text-xs text-muted-foreground">
          Reminders appear {DATE_REMINDER_DAYS} days ahead, in time to mail a card.
        </p>
      </div>
      {adding && (
        <div className="grid gap-3 border-b border-border/70 px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <FormField label="What is the date?">
            <Input
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
              }}
            />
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
          <Button
            size="sm"
            className="h-9"
            onClick={add}
            disabled={!label.trim() || !date}
            loading={updateClient.isPending}
          >
            Add
          </Button>
        </div>
      )}
      <ul className="divide-y divide-border/60">
        {client.dateOfBirth && <DateRow client={client} label="Birthday" date={client.dateOfBirth} />}
        {others.map((d) => (
          <DateRow
            key={d.id}
            client={client}
            label={d.label}
            date={d.date}
            onRemove={() => {
              updateClient.mutate({ id: client.id, importantDates: others.filter((x) => x.id !== d.id) });
            }}
          />
        ))}
        {!client.dateOfBirth && others.length === 0 && (
          <li className="px-4 py-3 text-sm text-muted-foreground">No dates recorded yet.</li>
        )}
      </ul>
    </section>
  );
}

const channelIcon: Record<CommunicationChannel, typeof Mail> = {
  Email: Mail,
  'Mailed card': Gift,
  'E-greeting': MailOpen,
  Phone,
};
const outcomeTone: Record<AlertOutcome, Tone> = {
  'No action required': 'green',
  'Action taken': 'blue',
  Monitoring: 'amber',
};

export function CommunicationHistory({ client }: { client: Client }) {
  const items = [...(client.communications ?? [])].sort((a, b) => b.date.getTime() - a.date.getTime());
  return (
    <section aria-labelledby={`comms-${client.id}`}>
      <h3 id={`comms-${client.id}`} className="eyebrow mb-2">
        Communication history · {items.length}
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No messages sent yet.</p>
      ) : (
        <ul className="divide-y divide-border/60 rounded-lg border">
          {items.map((m) => {
            const Icon = channelIcon[m.channel];
            return (
              <li key={m.id} className="flex items-start gap-3 px-3 py-2.5">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{m.subject}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.channel} · {shortDate(m.date)} · {m.sentBy}
                    {m.templateName ? ` · ${m.templateName}` : ''}
                  </p>
                  {m.alertTitle && <p className="mt-1 text-xs">Alert: {m.alertTitle}</p>}
                  {m.body && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{m.body}</p>}
                </div>
                {m.outcome && (
                  <Pill tone={outcomeTone[m.outcome]} dot={false}>
                    {m.outcome}
                  </Pill>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
