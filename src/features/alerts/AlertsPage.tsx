import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowRight, Bot, Check, Inbox, Link2, Mail, MoreHorizontal, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { AlertStatusBadge, ConfidenceBadge, SeverityBadge } from '@/components/status/StatusBadges';
import { Button } from '@/components/ui/Button';
import { Dialog, SheetContent } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/Menu';
import { Tag } from '@/components/ui/Pill';
import { SimpleSelect } from '@/components/ui/Select';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { SegmentedControl } from '@/components/ui/Tabs';
import { ALERT_TYPES } from '@/data/schemas/entities';
import {
  ALERT_STATUS_TABS,
  EMPTY_ALERT_FILTERS,
  canEscalate,
  countByStatus,
  filterAlerts,
  isStale,
  triageSteps,
  type AlertFilters,
} from '@/domain/alerts';
import { ConvertCaseDialog } from '@/features/cases/components/ConvertCaseDialog';
import { useSearchParam } from '@/hooks/useSearchParam';
import { useEscalateAlert, useOpenCaseFromAlert, useSetAlertStatus } from '@/services/api/mutations';
import { useAlerts, useCases } from '@/services/api/queries';
import type { Alert, AlertType, Case, Severity } from '@/types/domain';
import { cn } from '@/utils/cn';
import { dateTime, timeAgo } from '@/utils/format';
import { LinkClientDialog } from './LinkClientDialog';
import { ReplyToClientDialog } from './ReplyToClientDialog';

function TriageSteps({ alert }: { alert: Alert }) {
  const steps = triageSteps(alert);
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Triage progress">
      {steps.map((s, i) => (
        <li key={s.label} className="flex items-center gap-2">
          <span
            aria-hidden
            className={cn(
              'flex size-5 items-center justify-center rounded-full text-2xs font-semibold',
              s.done ? 'bg-success text-success-foreground' : 'border bg-muted text-muted-foreground',
            )}
          >
            {s.done ? <Check className="size-3" /> : i + 1}
          </span>
          <span className={cn('text-xs', s.done ? 'font-medium text-foreground' : 'text-muted-foreground')}>
            {s.label}
            <span className="sr-only">{s.done ? ' (done)' : ' (to do)'}</span>
          </span>
          {i < steps.length - 1 && <span aria-hidden className="h-px w-4 bg-border" />}
        </li>
      ))}
    </ol>
  );
}

interface Actions {
  view: (a: Alert) => void;
  link: (a: Alert) => void;
  openCase: (a: Alert) => void;
  escalate: (a: Alert) => void;
  reply: (a: Alert) => void;
  dismiss: (a: Alert) => void;
}

function RowActions({ alert, actions, cases }: { alert: Alert; actions: Actions; cases: readonly Case[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${alert.title}`} className="relative z-10">
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onSelect={() => {
            actions.view(alert);
          }}
        >
          View details
        </DropdownMenuItem>
        {!alert.clientId && (
          <DropdownMenuItem
            onSelect={() => {
              actions.link(alert);
            }}
          >
            <Link2 aria-hidden /> Link to client
          </DropdownMenuItem>
        )}
        {alert.clientId && !alert.caseId && (
          <DropdownMenuItem
            onSelect={() => {
              actions.openCase(alert);
            }}
          >
            <Plus aria-hidden /> Open case
          </DropdownMenuItem>
        )}
        {canEscalate(alert, cases) && (
          <DropdownMenuItem
            onSelect={() => {
              actions.escalate(alert);
            }}
          >
            Escalate to Identity Theft
          </DropdownMenuItem>
        )}
        {alert.caseId && (
          <DropdownMenuItem asChild>
            <Link to={`/cases/${alert.caseId}`}>Go to case</Link>
          </DropdownMenuItem>
        )}
        {alert.clientId && (
          <DropdownMenuItem
            onSelect={() => {
              actions.reply(alert);
            }}
          >
            Email client
          </DropdownMenuItem>
        )}
        {alert.status !== 'Dismissed' && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              destructive
              onSelect={() => {
                actions.dismiss(alert);
              }}
            >
              Dismiss
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AlertDetail({
  alert,
  cases,
  actions,
  busy,
}: {
  alert: Alert;
  cases: readonly Case[];
  actions: Actions;
  busy: boolean;
}) {
  const facts: [string, string][] = [
    ['Received', dateTime(alert.receivedAt)],
    ['Source', alert.source],
    ['Type', alert.type],
    ['Client', alert.clientName ?? 'Not linked'],
    ...(alert.outcome ? ([['Outcome', alert.outcome]] as [string, string][]) : []),
  ];
  return (
    <>
      <div className="space-y-3 border-b p-6 pr-12">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={alert.severity} />
          <AlertStatusBadge status={alert.status} />
          <span className="text-xs text-muted-foreground">{timeAgo(alert.receivedAt)}</span>
        </div>
        <DialogPrimitive.Title className="text-lg font-semibold leading-snug">{alert.title}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="sr-only">Alert details and triage actions</DialogPrimitive.Description>
        <TriageSteps alert={alert} />
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-6">
        <p className="text-sm leading-relaxed">{alert.description}</p>
        {alert.aiSuggestion && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Bot className="size-3.5" aria-hidden /> Suggested next step
            </p>
            <p className="mt-1.5 text-sm">{alert.aiSuggestion}</p>
          </div>
        )}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 font-medium">{v}</dd>
            </div>
          ))}
          <div>
            <dt className="text-xs text-muted-foreground">Confidence</dt>
            <dd className="mt-1">
              <ConfidenceBadge confidence={alert.confidence} />
            </dd>
          </div>
        </dl>
        {alert.rawContent && (
          <div>
            <p className="eyebrow mb-2">Raw content</p>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">
              {alert.rawContent}
            </pre>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t p-4">
        <div className="flex flex-wrap gap-2">
          {!alert.clientId && (
            <Button
              className="flex-1"
              onClick={() => {
                actions.link(alert);
              }}
            >
              <Link2 aria-hidden /> Link to client
            </Button>
          )}
          {alert.clientId && !alert.caseId && (
            <Button
              className="flex-1"
              loading={busy}
              onClick={() => {
                actions.openCase(alert);
              }}
            >
              {!busy && <Plus aria-hidden />} Open case
            </Button>
          )}
          {canEscalate(alert, cases) && (
            <Button
              className="flex-1"
              onClick={() => {
                actions.escalate(alert);
              }}
            >
              Escalate to Identity Theft
            </Button>
          )}
          {alert.caseId && (
            <Button className="flex-1" variant="outline" asChild>
              <Link to={`/cases/${alert.caseId}`}>
                Go to case <ArrowRight aria-hidden />
              </Link>
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {alert.clientId && (
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                actions.reply(alert);
              }}
            >
              <Mail aria-hidden /> Email client
            </Button>
          )}
          {alert.status !== 'Dismissed' && (
            <Button
              variant="outline"
              className={alert.clientId ? '' : 'flex-1'}
              onClick={() => {
                actions.dismiss(alert);
              }}
            >
              Dismiss
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

function AlertsInbox({ alerts, cases }: { alerts: Alert[]; cases: Case[] }) {
  const navigate = useNavigate();
  const [openId, setOpenId] = useSearchParam('open');
  const [filters, setFilters] = useState<AlertFilters>(EMPTY_ALERT_FILTERS);
  const [linkTarget, setLinkTarget] = useState<Alert | null>(null);
  const [replyTo, setReplyTo] = useState<Alert | null>(null);
  const [escalateTarget, setEscalateTarget] = useState<Alert | null>(null);
  const setStatus = useSetAlertStatus();
  const openCase = useOpenCaseFromAlert();
  const escalate = useEscalateAlert();

  const selected = alerts.find((a) => a.id === openId) ?? null;
  const counts = useMemo(() => countByStatus(alerts), [alerts]);
  const filtered = useMemo(() => filterAlerts(alerts, filters), [alerts, filters]);
  const filtersActive =
    filters.query !== '' || filters.type !== 'all' || filters.severity !== 'all' || filters.status !== 'all';
  const set = <K extends keyof AlertFilters>(k: K, v: AlertFilters[K]) => {
    setFilters((f) => ({ ...f, [k]: v }));
  };

  const actions: Actions = {
    view: (a) => {
      setOpenId(a.id);
    },
    link: setLinkTarget,
    reply: setReplyTo,
    escalate: setEscalateTarget,
    openCase: (a) => {
      openCase.mutate(a.id, {
        onSuccess: ({ caseId }) => {
          toast.success('Case opened from alert');
          void navigate(`/cases/${caseId}`);
        },
      });
    },
    dismiss: (a) => {
      const previous = a.status;
      // Close the detail panel: its modal overlay would otherwise block the Undo toast.
      if (openId === a.id) setOpenId(null);
      setStatus.mutate(
        { id: a.id, status: 'Dismissed' },
        {
          onSuccess: () => {
            toast('Alert dismissed', {
              action: {
                label: 'Undo',
                onClick: () => {
                  setStatus.mutate({ id: a.id, status: previous });
                },
              },
            });
          },
        },
      );
    },
  };

  return (
    <>
      <div className="surface overflow-hidden">
        <div className="border-b border-border/70 p-3">
          <SegmentedControl
            label="Alert status"
            value={filters.status}
            onChange={(v) => {
              set('status', v);
            }}
            options={ALERT_STATUS_TABS.map((s) => ({ id: s, label: s === 'all' ? 'All' : s, count: counts[s] }))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-border/70 p-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              aria-label="Search alerts"
              placeholder="Search title, client, source…"
              value={filters.query}
              onChange={(e) => {
                set('query', e.target.value);
              }}
              className="pl-9"
            />
          </div>
          <SimpleSelect<AlertType | 'all'>
            aria-label="Filter by type"
            className="w-[150px]"
            value={filters.type}
            onValueChange={(v) => {
              set('type', v);
            }}
            options={[{ value: 'all', label: 'All types' }, ...ALERT_TYPES]}
          />
          <SimpleSelect<Severity | 'all'>
            aria-label="Filter by severity"
            className="w-[150px]"
            value={filters.severity}
            onValueChange={(v) => {
              set('severity', v);
            }}
            options={[{ value: 'all', label: 'Any severity' }, 'High', 'Medium', 'Low']}
          />
          {filtersActive && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9 text-muted-foreground"
              onClick={() => {
                setFilters(EMPTY_ALERT_FILTERS);
              }}
            >
              <X aria-hidden /> Clear
            </Button>
          )}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title={filtersActive ? 'No alerts match these filters' : 'Inbox zero'}
            description={filtersActive ? 'Try widening your search.' : 'New alerts from connectors will land here.'}
            action={
              filtersActive ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFilters(EMPTY_ALERT_FILTERS);
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <caption className="sr-only">Alerts, newest first</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-8 pr-0">
                    <span className="sr-only">Unread</span>
                  </th>
                  <th scope="col">Alert</th>
                  <th scope="col">Severity</th>
                  <th scope="col" className="hidden lg:table-cell">
                    Confidence
                  </th>
                  <th scope="col">Client</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="hidden md:table-cell">
                    Received
                  </th>
                  <th scope="col" className="w-12">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr
                    key={a.id}
                    data-clickable="true"
                    className={cn('relative', a.status === 'New' && 'bg-primary/[0.025]')}
                  >
                    <td className="pr-0">
                      {a.status === 'New' && <span aria-hidden className="block size-2 rounded-full bg-primary" />}
                    </td>
                    <td className="max-w-[340px]">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenId(a.id);
                        }}
                        className={cn(
                          'row-link block max-w-full truncate text-left focus-visible:underline focus-visible:outline-none',
                          a.status === 'New' ? 'font-semibold' : 'font-medium',
                        )}
                      >
                        {a.status === 'New' && <span className="sr-only">New: </span>}
                        {a.title}
                      </button>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.type} · {a.source}
                      </p>
                    </td>
                    <td>
                      <SeverityBadge severity={a.severity} />
                    </td>
                    <td className="relative z-10 hidden lg:table-cell">
                      <ConfidenceBadge confidence={a.confidence} />
                    </td>
                    <td>{a.clientName ?? <span className="text-xs italic text-muted-foreground">Unlinked</span>}</td>
                    <td>
                      <AlertStatusBadge status={a.status} />
                    </td>
                    <td className="tabular hidden whitespace-nowrap text-muted-foreground md:table-cell">
                      {timeAgo(a.receivedAt)}
                      {isStale(a) && (
                        <span className="ml-2">
                          <Tag tone="red">Not triaged</Tag>
                        </span>
                      )}
                    </td>
                    <td>
                      <RowActions alert={a} actions={actions} cases={cases} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filtered.length > 0 && (
          <p className="border-t border-border/70 px-4 py-2.5 text-xs text-muted-foreground" aria-live="polite">
            Showing {filtered.length} of {alerts.length} alerts
          </p>
        )}
      </div>

      <Dialog
        open={!!selected}
        onOpenChange={(o) => {
          if (!o) setOpenId(null);
        }}
      >
        <SheetContent>
          {selected && <AlertDetail alert={selected} cases={cases} actions={actions} busy={openCase.isPending} />}
        </SheetContent>
      </Dialog>

      <LinkClientDialog
        alert={linkTarget}
        onOpenChange={(o) => {
          if (!o) setLinkTarget(null);
        }}
      />
      {replyTo && (
        <ReplyToClientDialog
          alert={replyTo}
          onOpenChange={(o) => {
            if (!o) setReplyTo(null);
          }}
        />
      )}
      {escalateTarget && (
        <ConvertCaseDialog
          open
          onOpenChange={(o) => {
            if (!o) setEscalateTarget(null);
          }}
          clientName={escalateTarget.clientName ?? 'This client'}
          defaultSource="Vendor alert"
          defaultReason={escalateTarget.title}
          onConvert={(v) => escalate.mutateAsync({ id: escalateTarget.id, ...v })}
          onConverted={() => {
            if (escalateTarget.caseId) void navigate(`/cases/${escalateTarget.caseId}`);
          }}
        />
      )}
    </>
  );
}

export default function AlertsPage() {
  const alerts = useAlerts();
  const cases = useCases();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Alerts"
        description="Every Equifax alert in one place. Link it to a client, then dismiss it, open a case, or escalate to Identity Theft."
      />
      <QueryState
        query={{
          data: alerts.data && cases.data ? { alerts: alerts.data, cases: cases.data } : undefined,
          isPending: alerts.isPending || cases.isPending,
          isError: alerts.isError || cases.isError,
          error: alerts.error ?? cases.error,
          refetch: () => Promise.all([alerts.refetch(), cases.refetch()]),
        }}
        loading={<PageSkeleton label="Loading alerts" />}
      >
        {(d) => <AlertsInbox alerts={d.alerts} cases={d.cases} />}
      </QueryState>
    </div>
  );
}
