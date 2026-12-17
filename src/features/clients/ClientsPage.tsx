import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Briefcase, Eye, EyeOff, Mail, MapPin, Phone, Plus, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { CaseStatusBadge, SeverityBadge } from '@/components/status/StatusBadges';
import { Button } from '@/components/ui/Button';
import { Dialog, SheetContent } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Pill, type Tone } from '@/components/ui/Pill';
import { SimpleSelect } from '@/components/ui/Select';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { CLIENT_STATUSES, CLIENT_TIERS } from '@/data/schemas/entities';
import { activeCheckInDays, checkInLabel, quarterlyGap } from '@/domain/engagement';
import { useCreateParam, useSearchParam } from '@/hooks/useSearchParam';
import { useRevealClient } from '@/services/api/mutations';
import { useCases, useClients } from '@/services/api/queries';
import type { Case, Client, ClientStatus, ClientTier, SensitivityLevel } from '@/types/domain';
import { cn } from '@/utils/cn';
import { initials, shortDate } from '@/utils/format';
import { ClientDates, CommunicationHistory } from './ClientExtras';
import { ClientIntakeDialog } from './ClientIntakeDialog';

const sensitivityTone: Record<SensitivityLevel, Tone> = { Critical: 'red', High: 'amber', Standard: 'gray' };
const statusTone: Record<ClientStatus, Tone> = { Active: 'green', Onboarding: 'blue', Dormant: 'gray' };

/**
 * Contact details stay hidden until revealed. Hidden values are not in the
 * page at all (the prototype only blurred them, so screen readers read them
 * out). Every reveal is recorded in the audit log by the server first.
 */
function ContactCard({ client }: { client: Client }) {
  const reveal = useRevealClient();
  const [revealed, setRevealed] = useState(false);
  const hasAny = !!(client.email ?? client.phone ?? client.address);
  const rows = [
    { icon: Mail, label: 'Email', value: client.email },
    { icon: Phone, label: 'Phone', value: client.phone },
    { icon: MapPin, label: 'Address', value: client.address },
  ];
  return (
    <section aria-labelledby={`contact-${client.id}`} className="rounded-lg border">
      <div className="flex items-center justify-between border-b border-border/70 px-4 py-2.5">
        <h3 id={`contact-${client.id}`} className="eyebrow">
          Contact
        </h3>
        <Button
          variant="ghost"
          size="sm"
          disabled={!hasAny}
          loading={reveal.isPending}
          aria-pressed={revealed}
          onClick={() => {
            if (revealed) setRevealed(false);
            else
              reveal.mutate(client.id, {
                onSuccess: () => {
                  setRevealed(true);
                },
              });
          }}
        >
          {!reveal.isPending && (revealed ? <EyeOff aria-hidden /> : <Eye aria-hidden />)}
          {revealed ? 'Hide' : 'Reveal'}
        </Button>
      </div>
      <dl className="space-y-3 p-4 text-sm" aria-live="polite">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-3">
            <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <dt className="sr-only">{label}</dt>
            <dd className={cn('truncate', !value && 'text-muted-foreground')}>
              {!value ? 'Not on file' : revealed ? value : <span aria-label={`${label} hidden`}>••••••••</span>}
            </dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-border/70 px-4 py-2 text-2xs text-muted-foreground">
        Reveals are recorded in the audit log.
      </p>
    </section>
  );
}

function ClientPanel({ client, cases }: { client: Client; cases: Case[] }) {
  const clientCases = cases.filter((c) => c.clientId === client.id);
  return (
    <>
      <div className="border-b p-6 pr-12">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-12 items-center justify-center rounded-xl bg-muted text-base font-semibold text-muted-foreground"
          >
            {initials(client.name)}
          </span>
          <div>
            <DialogPrimitive.Title className="text-lg font-semibold">{client.name}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm text-muted-foreground">
              {client.householdName && `${client.householdName} · `}
              {client.tier} · client since {shortDate(client.createdAt)}
            </DialogPrimitive.Description>
          </div>
        </div>
      </div>
      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        <div className="flex flex-wrap gap-1.5">
          <Pill tone={statusTone[client.status]}>{client.status}</Pill>
          <Pill tone={sensitivityTone[client.sensitivityLevel]} dot={false}>
            {client.sensitivityLevel} sensitivity
          </Pill>
          <Pill tone="gray" dot={false}>
            {client.cadence} check-ins
          </Pill>
          {client.serviceTier && (
            <Pill tone="gray" dot={false}>
              {client.serviceTier}
            </Pill>
          )}
          {client.contract?.endDate && (
            <Pill tone="gray" dot={false}>
              Contract ends {shortDate(client.contract.endDate)}
            </Pill>
          )}
          {client.referringFirm && (
            <Pill tone="gray" dot={false}>
              Referred by {client.referringFirm}
            </Pill>
          )}
        </div>
        <ContactCard key={client.id} client={client} />
        <ClientDates client={client} />
        {client.notes && (
          <div>
            <h3 className="eyebrow mb-1.5">Notes</h3>
            <p className="text-sm">{client.notes}</p>
          </div>
        )}
        <section aria-labelledby={`cases-${client.id}`}>
          <h3 id={`cases-${client.id}`} className="eyebrow mb-2">
            Cases · {clientCases.length}
          </h3>
          {clientCases.length === 0 ? (
            <p className="text-sm text-muted-foreground">No cases for this client.</p>
          ) : (
            <ul className="divide-y divide-border/60 rounded-lg border">
              {clientCases.map((k) => (
                <li key={k.id}>
                  <Link
                    to={`/cases/${k.id}`}
                    className="flex w-full flex-wrap items-center gap-3 px-3 py-2.5 text-left hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none"
                  >
                    <Briefcase className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{k.incidentType}</span>
                    <SeverityBadge severity={k.severity} />
                    <CaseStatusBadge status={k.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <CommunicationHistory client={client} />
      </div>
    </>
  );
}

function ClientsDirectory({ clients, cases, onCreate }: { clients: Client[]; cases: Case[]; onCreate: () => void }) {
  const [focusId, setFocusId] = useSearchParam('focus');
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState<ClientTier | 'all'>('all');
  const [status, setStatus] = useState<ClientStatus | 'all'>('all');
  const focused = clients.find((c) => c.id === focusId) ?? null;

  const openCases = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cases) if (c.status !== 'Closed') m.set(c.clientId, (m.get(c.clientId) ?? 0) + 1);
    return m;
  }, [cases]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clients.filter(
      (c) =>
        (tier === 'all' || c.tier === tier) &&
        (status === 'all' || c.status === status) &&
        (!q || [c.name, c.tier, c.preferredContact].some((f) => f.toLowerCase().includes(q))),
    );
  }, [clients, query, tier, status]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search clients"
            placeholder="Search clients…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <SimpleSelect<ClientTier | 'all'>
          aria-label="Filter by client type"
          className="w-[190px]"
          value={tier}
          onValueChange={setTier}
          options={[{ value: 'all', label: 'All tiers' }, ...CLIENT_TIERS]}
        />
        <SimpleSelect<ClientStatus | 'all'>
          aria-label="Filter by status"
          className="w-[150px]"
          value={status}
          onValueChange={setStatus}
          options={[{ value: 'all', label: 'Any status' }, ...CLIENT_STATUSES]}
        />
        <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
          {filtered.length} clients
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="surface">
          <EmptyState
            icon={Users}
            title={clients.length ? 'No clients match' : 'No clients yet'}
            action={
              clients.length === 0 ? (
                <Button size="sm" onClick={onCreate}>
                  Add client
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Clients">
          {filtered.map((c) => {
            const open = openCases.get(c.id) ?? 0;
            const due = activeCheckInDays(c);
            const gap = quarterlyGap(c);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => {
                    setFocusId(c.id);
                  }}
                  className="surface-interactive focus-ring flex h-full w-full flex-col p-4 text-left"
                >
                  <span className="flex w-full items-start gap-3">
                    <span
                      aria-hidden
                      className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-semibold text-muted-foreground"
                    >
                      {initials(c.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{c.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {c.tier}
                        {c.serviceTier && ` · ${c.serviceTier}`}
                      </span>
                      {gap && <span className="block truncate text-xs font-medium text-destructive">{gap}</span>}
                    </span>
                    <Pill tone={statusTone[c.status]}>{c.status}</Pill>
                  </span>
                  <span className="mt-4 flex flex-wrap gap-1.5">
                    <Pill tone={sensitivityTone[c.sensitivityLevel]} dot={false}>
                      {c.sensitivityLevel}
                    </Pill>
                    <Pill tone="gray" dot={false}>
                      {c.cadence}
                    </Pill>
                    <Pill tone="gray" dot={false}>
                      {c.preferredContact}
                    </Pill>
                  </span>
                  <span className="mt-4 grid w-full grid-cols-2 gap-3 border-t border-border/70 pt-3 text-xs">
                    <span>
                      <span className="block text-muted-foreground">Open cases</span>
                      <span className={cn('tabular mt-0.5 block text-sm font-semibold', open > 0 && 'text-primary')}>
                        {open}
                      </span>
                    </span>
                    <span>
                      <span className="block text-muted-foreground">Next check-in</span>
                      <span
                        className={cn(
                          'tabular mt-0.5 block text-sm font-semibold',
                          due !== null && due <= 0 && 'text-destructive',
                          due !== null && due > 0 && due <= 2 && 'text-warning',
                        )}
                      >
                        {checkInLabel(due)}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={!!focused}
        onOpenChange={(o) => {
          if (!o) setFocusId(null);
        }}
      >
        <SheetContent className="sm:max-w-[480px]">
          {focused && <ClientPanel client={focused} cases={cases} />}
        </SheetContent>
      </Dialog>
    </>
  );
}

export default function ClientsPage() {
  const clients = useClients();
  const cases = useCases();
  const [createOpen, setCreateOpen] = useCreateParam();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Clients"
        description="Profiles, sensitivity, and check-in cadence. Contact details stay hidden until you reveal them."
        actions={
          <Button
            onClick={() => {
              setCreateOpen(true);
            }}
          >
            <Plus aria-hidden /> New client
          </Button>
        }
      />
      <QueryState
        query={{
          data: clients.data && cases.data ? { clients: clients.data, cases: cases.data } : undefined,
          isPending: clients.isPending || cases.isPending,
          isError: clients.isError || cases.isError,
          error: clients.error ?? cases.error,
          refetch: () => Promise.all([clients.refetch(), cases.refetch()]),
        }}
        loading={<PageSkeleton label="Loading clients" />}
      >
        {(d) => (
          <ClientsDirectory
            clients={d.clients}
            cases={d.cases}
            onCreate={() => {
              setCreateOpen(true);
            }}
          />
        )}
      </QueryState>
      <ClientIntakeDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
