import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronRight,
  Circle,
  FileText,
  FileWarning,
  MessageSquare,
  MessagesSquare,
  Plus,
  RefreshCw,
  Repeat,
  Send,
  SearchX,
  StickyNote,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { EmptyState, ErrorState } from '@/components/common/States';
import {
  AlertStatusBadge,
  BenchmarkBar,
  CaseStatusBadge,
  DocumentStatusBadge,
  PriorityBadge,
  SeverityBadge,
  SlaIndicator,
} from '@/components/status/StatusBadges';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Input';
import { Pill } from '@/components/ui/Pill';
import { SimpleSelect } from '@/components/ui/Select';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { CASE_STATUSES } from '@/data/schemas/entities';
import { canConvert } from '@/domain/cases';
import { JOURNEY_LABEL } from '@/domain/journeys';
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog';
import { useSearchParam } from '@/hooks/useSearchParam';
import { ApiError } from '@/services/api/client';
import {
  useAddCaseNote,
  useCompleteStep,
  useConvertCase,
  useSetCaseStatus,
  useSetDocumentStatus,
  useSetTaskStatus,
} from '@/services/api/mutations';
import { useAlerts, useCase, useClients, useDocuments, useTasks } from '@/services/api/queries';
import type { Case, CaseStatus, DocumentStatus, TimelineEvent } from '@/types/domain';
import { cn } from '@/utils/cn';
import { dateTime, initials, shortDate, timeAgo, timeUntil } from '@/utils/format';
import { ContractTab, HouseholdTab, MeetingsTab, TouchpointsTab } from './components/CaseTabs';
import { ConvertCaseDialog } from './components/ConvertCaseDialog';
import { JourneyPanel } from './components/JourneyPanel';

const eventIcon: Record<TimelineEvent['type'], typeof Circle> = {
  note: StickyNote,
  status_change: RefreshCw,
  alert_linked: Bell,
  task_created: CheckCircle2,
  document_received: FileText,
  communication: MessagesSquare,
};

const TABS = ['activity', 'tasks', 'alerts', 'documents', 'meetings', 'household', 'contract', 'touchpoints'] as const;
type Tab = (typeof TABS)[number];
const isTab = (v: string | null): v is Tab => v !== null && (TABS as readonly string[]).includes(v);

function ActivityTab({ caseItem }: { caseItem: Case }) {
  const addNote = useAddCaseNote();
  const [note, setNote] = useState('');
  const timeline = useMemo(
    () => [...caseItem.timeline].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
    [caseItem.timeline],
  );
  const submit = () => {
    const text = note.trim();
    if (!text) return;
    addNote.mutate(
      { id: caseItem.id, text },
      {
        onSuccess: () => {
          setNote('');
        },
      },
    );
  };
  return (
    <div className="surface">
      <div className="border-b border-border/70 p-4">
        <FormField label={<span className="sr-only">Internal note</span>} hint="Press ⌘/Ctrl + Enter to add.">
          <Textarea
            rows={2}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
            }}
            placeholder="Add an internal note…"
            className="resize-none"
          />
        </FormField>
        <div className="mt-2 flex justify-end">
          <Button size="sm" onClick={submit} disabled={!note.trim()} loading={addNote.isPending}>
            {!addNote.isPending && <Send aria-hidden />} Add note
          </Button>
        </div>
      </div>
      {timeline.length === 0 ? (
        <EmptyState icon={StickyNote} title="No activity yet" compact />
      ) : (
        <ol className="relative p-5" aria-label="Case activity, newest first">
          <span className="absolute bottom-8 left-[33px] top-8 w-px bg-border" aria-hidden />
          {timeline.map((e) => {
            const Icon = eventIcon[e.type];
            return (
              <li key={e.id} className="relative flex gap-4 pb-5 last:pb-0">
                <span className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border bg-card">
                  <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="text-sm">{e.description}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {e.user && `${e.user} · `}
                    <time dateTime={e.timestamp.toISOString()}>{dateTime(e.timestamp)}</time>
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function CaseDetail({ c }: { c: Case }) {
  const [tabParam, setTabParam] = useSearchParam('tab');
  const tab: Tab = isTab(tabParam) ? tabParam : 'activity';
  const [taskOpen, setTaskOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const { data: clients = [] } = useClients();
  const { data: tasks = [] } = useTasks();
  const { data: alerts = [] } = useAlerts();
  const { data: documents = [] } = useDocuments();
  const setStatus = useSetCaseStatus();
  const completeStep = useCompleteStep();
  const convert = useConvertCase();
  const setTaskStatus = useSetTaskStatus();
  const setDocStatus = useSetDocumentStatus();

  const client = clients.find((x) => x.id === c.clientId);
  const caseTasks = tasks.filter((t) => t.caseId === c.id);
  const caseAlerts = alerts.filter((a) => a.caseId === c.id);
  const caseDocs = documents.filter((d) => d.caseId === c.id || (!d.caseId && d.clientId === c.clientId));
  const doneTasks = caseTasks.filter((t) => t.status === 'Done').length;
  const title = c.journey ? JOURNEY_LABEL[c.journey] : c.incidentType;
  useDocumentTitle(`${c.clientName} · ${title}`);

  const changeStatus = (status: CaseStatus) => {
    if (status === c.status) return;
    setStatus.mutate({ id: c.id, status }, { onSuccess: () => toast.success(`Status set to ${status}`) });
  };

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb">
        <ol className="flex items-center gap-1 text-sm text-muted-foreground">
          <li>
            <Link
              to="/cases"
              className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cases
            </Link>
          </li>
          <li aria-hidden>
            <ChevronRight className="size-3.5" />
          </li>
          <li aria-current="page" className="truncate text-foreground">
            {c.clientName} · {title}
          </li>
        </ol>
      </nav>

      <div className="surface p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={c.severity} />
              <CaseStatusBadge status={c.status} />
              {client && (
                <Pill tone={client.sensitivityLevel === 'Critical' ? 'red' : 'gray'} dot={false}>
                  {client.sensitivityLevel} sensitivity
                </Pill>
              )}
            </div>
            <h1 tabIndex={-1} data-page-heading className="mt-3 text-2xl font-semibold tracking-tight">
              {title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {client?.householdName ?? c.clientName}
              {c.journey && c.incidentType !== 'No incident' && ` · ${c.incidentType}`}
              {client && ` · ${client.tier}`}
              {client?.serviceTier && ` · ${client.serviceTier}`} · opened {shortDate(c.createdAt)} · updated{' '}
              {timeAgo(c.updatedAt)}
            </p>
            {c.summary && <p className="mt-4 max-w-3xl text-sm leading-relaxed">{c.summary}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <SimpleSelect<CaseStatus>
              aria-label="Case status"
              className="w-[200px]"
              value={c.status}
              onValueChange={changeStatus}
              options={CASE_STATUSES}
              disabled={setStatus.isPending}
            />
            {canConvert(c) && (
              <Button
                variant="outline"
                onClick={() => {
                  setConvertOpen(true);
                }}
              >
                <Repeat aria-hidden /> Convert to Identity Theft
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link to={`/ai?case=${c.id}`}>
                <MessageSquare aria-hidden /> Ask Atlas
              </Link>
            </Button>
          </div>
        </div>

        <dl
          className={cn(
            'mt-6 grid grid-cols-2 gap-4 border-t border-border/70 pt-5',
            c.journey === 'Identity Theft' ? 'xl:grid-cols-5' : 'md:grid-cols-4',
          )}
        >
          {c.journey === 'Identity Theft' && (
            <div className="col-span-2 xl:col-span-1">
              <dt className="eyebrow">200-hour benchmark</dt>
              <dd className="mt-1.5">
                <BenchmarkBar hoursUsed={c.hoursUsed ?? 0} />
              </dd>
            </div>
          )}
          <div>
            <dt className="eyebrow">Response SLA</dt>
            <dd className="mt-1.5">
              <SlaIndicator caseItem={c} />
            </dd>
          </div>
          <div>
            <dt className="eyebrow">Owner</dt>
            <dd className="mt-1.5 flex items-center gap-2 text-sm font-medium">
              <span
                aria-hidden
                className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-2xs font-semibold text-primary"
              >
                {initials(c.owner)}
              </span>
              {c.owner}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">Tasks</dt>
            <dd className="tabular mt-1.5 text-sm font-medium">
              {doneTasks}/{caseTasks.length} done
              {caseTasks.length > 0 && (
                <span aria-hidden className="mt-1.5 block h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-success"
                    style={{ width: `${(doneTasks / caseTasks.length) * 100}%` }}
                  />
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="eyebrow">Collaborators</dt>
            <dd className="mt-1.5">
              {c.collaborators.length === 0 ? (
                <span className="text-sm text-muted-foreground">None</span>
              ) : (
                <ul className="flex -space-x-1.5" aria-label={c.collaborators.join(', ')}>
                  {c.collaborators.map((p) => (
                    <li
                      key={p}
                      title={p}
                      aria-hidden
                      className="flex size-6 items-center justify-center rounded-full bg-muted text-2xs font-semibold ring-2 ring-card"
                    >
                      {initials(p)}
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <JourneyPanel
        caseItem={c}
        client={client}
        completing={completeStep.isPending}
        onOpenTouchpoints={() => {
          setTabParam('touchpoints');
        }}
        onCompleteStep={() => {
          const from = c.step ?? 1;
          completeStep.mutate(c.id, { onSuccess: () => toast.success(`Step ${from} complete`) });
        }}
      />

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTabParam(v === 'activity' ? null : v);
        }}
      >
        <TabsList aria-label="Case sections">
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="tasks">Tasks · {caseTasks.length}</TabsTrigger>
          <TabsTrigger value="alerts">Alerts · {caseAlerts.length}</TabsTrigger>
          <TabsTrigger value="documents">Documents · {caseDocs.length}</TabsTrigger>
          <TabsTrigger value="meetings">Meetings · {(c.meetings ?? []).length}</TabsTrigger>
          <TabsTrigger value="household">Household</TabsTrigger>
          <TabsTrigger value="contract">Contract term</TabsTrigger>
          <TabsTrigger value="touchpoints">Touchpoints</TabsTrigger>
        </TabsList>

        <TabsContent value="activity">
          <ActivityTab caseItem={c} />
        </TabsContent>

        <TabsContent value="tasks">
          <div className="surface">
            <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
              <p className="text-sm text-muted-foreground">{caseTasks.length - doneTasks} open</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setTaskOpen(true);
                }}
              >
                <Plus aria-hidden /> Add task
              </Button>
            </div>
            {caseTasks.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="No tasks on this case" compact />
            ) : (
              <ul className="divide-y divide-border/60">
                {caseTasks.map((t) => {
                  const due = t.dueDate ? timeUntil(t.dueDate) : null;
                  const done = t.status === 'Done';
                  return (
                    <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setTaskStatus.mutate({ id: t.id, status: done ? 'Todo' : 'Done' });
                        }}
                        aria-label={`${done ? 'Mark not done' : 'Mark done'}: ${t.title}`}
                        aria-pressed={done}
                        className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {done ? (
                          <CheckCircle2 className="size-5 text-success" aria-hidden />
                        ) : (
                          <Circle className="size-5 text-muted-foreground hover:text-primary" aria-hidden />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate text-sm font-medium', done && 'text-muted-foreground line-through')}>
                          {t.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t.owner}
                          {t.onBehalfOf && ` · logged on behalf of ${t.onBehalfOf}`}
                          {t.blockedReason && <span className="text-destructive"> · Blocked: {t.blockedReason}</span>}
                        </p>
                      </div>
                      {!done && due && (
                        <span
                          className={cn(
                            'tabular hidden text-xs sm:inline',
                            due.overdue ? 'font-medium text-destructive' : 'text-muted-foreground',
                          )}
                        >
                          {due.label}
                        </span>
                      )}
                      <PriorityBadge priority={t.priority} />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </TabsContent>

        <TabsContent value="alerts">
          <div className="surface">
            {caseAlerts.length === 0 ? (
              <EmptyState
                icon={AlertTriangle}
                title="No linked alerts"
                description="Link alerts from the Alerts inbox."
                compact
              />
            ) : (
              <ul className="divide-y divide-border/60">
                {caseAlerts.map((a) => (
                  <li key={a.id}>
                    <Link
                      to={`/alerts?open=${a.id}`}
                      className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {a.source} · {timeAgo(a.receivedAt)}
                        </p>
                      </div>
                      <SeverityBadge severity={a.severity} />
                      <AlertStatusBadge status={a.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>

        <TabsContent value="documents">
          <div className="surface">
            {caseDocs.length === 0 ? (
              <EmptyState icon={FileWarning} title="No documents tracked" compact />
            ) : (
              <ul className="divide-y divide-border/60">
                {caseDocs.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{d.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.type}
                        {d.requestedAt && ` · requested ${shortDate(d.requestedAt)}`}
                      </p>
                    </div>
                    <DocumentStatusBadge status={d.status} />
                    <SimpleSelect<DocumentStatus>
                      aria-label={`Change status of ${d.name}`}
                      className="h-8 w-[140px]"
                      value={d.status}
                      onValueChange={(status) => {
                        setDocStatus.mutate({ id: d.id, status });
                      }}
                      options={['Requested', 'Received', 'Notarized', 'Verified']}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>

        <TabsContent value="meetings">
          <MeetingsTab caseItem={c} />
        </TabsContent>
        <TabsContent value="household">
          <HouseholdTab client={client} />
        </TabsContent>
        <TabsContent value="contract">
          <ContractTab client={client} />
        </TabsContent>
        <TabsContent value="touchpoints">
          <TouchpointsTab client={client} />
        </TabsContent>
      </Tabs>

      <TaskFormDialog open={taskOpen} onOpenChange={setTaskOpen} defaultCaseId={c.id} />
      <ConvertCaseDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        clientName={client?.householdName ?? c.clientName}
        onConvert={(v) => convert.mutateAsync({ id: c.id, ...v })}
      />
    </div>
  );
}

export default function CaseDetailPage() {
  const { id } = useParams();
  const query = useCase(id);

  if (query.isPending) return <PageSkeleton label="Loading the case" />;
  if (query.isError) {
    const notFound = query.error instanceof ApiError && query.error.isNotFound;
    return (
      <div className="surface">
        {notFound ? (
          <EmptyState
            icon={SearchX}
            title="Case not found"
            description="It may have been closed or removed."
            action={
              <Button variant="outline" asChild>
                <Link to="/cases">
                  <ArrowLeft aria-hidden /> Back to cases
                </Link>
              </Button>
            }
          />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </div>
    );
  }
  return <CaseDetail c={query.data} />;
}
