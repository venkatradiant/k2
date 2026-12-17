import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarClock,
  CheckSquare,
  Clock,
  FileText,
  MessageSquare,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { Panel } from '@/components/common/Panel';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, QueryState } from '@/components/common/States';
import { CaseStatusBadge, SeverityBadge, SlaIndicator } from '@/components/status/StatusBadges';
import { Button } from '@/components/ui/Button';
import { Tag } from '@/components/ui/Pill';
import { PageSkeleton } from '@/components/ui/Skeleton';
import {
  activeIncidents,
  attentionQueue,
  checkInsAndDates,
  controlCenterMetrics,
  pendingDocuments,
  recentAlerts,
  renewalsDue,
  todaySummary,
  type Workspace,
} from '@/domain/controlCenter';
import { isBreached } from '@/domain/cases';
import { BENCHMARK_HOURS } from '@/domain/journeys';
import { useCurrentUser } from '@/features/auth/authContext';
import { useWorkspace } from '@/services/api/useWorkspace';
import { cn } from '@/utils/cn';
import { firstName, greeting, longDate, timeAgo } from '@/utils/format';
import { InsightsPanel } from './InsightsPanel';

const rowButton =
  'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none';

function dayChip(days: number) {
  const tone =
    days <= 0
      ? 'bg-destructive/10 text-destructive'
      : days <= 2
        ? 'bg-warning/10 text-warning'
        : 'bg-muted text-muted-foreground';
  return (
    <span className={cn('tabular shrink-0 rounded-full px-2 py-0.5 text-xs font-medium', tone)}>
      {days < 0 ? `${-days}d late` : days === 0 ? 'Today' : `in ${days}d`}
    </span>
  );
}

function Dashboard({ w }: { w: Workspace }) {
  // Time-based rules are re-evaluated whenever the data changes.
  const { metrics, queue, incidents, alerts, docs, checkIns, renewals } = useMemo(() => {
    const now = Date.now();
    return {
      metrics: controlCenterMetrics(w, now),
      queue: attentionQueue(w, now),
      incidents: activeIncidents(w.cases),
      alerts: recentAlerts(w.alerts),
      docs: pendingDocuments(w.documents, w.clients, now),
      checkIns: checkInsAndDates(w.clients, now),
      renewals: renewalsDue(w.clients, now),
    };
  }, [w]);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          label="Open cases"
          value={metrics.openCases}
          icon={Briefcase}
          tone="primary"
          hint={`${metrics.highSeverity} high severity`}
          to="/cases"
        />
        <StatCard
          label="SLA at risk"
          value={metrics.slaRisk}
          icon={Clock}
          tone="danger"
          emphasize={metrics.slaRisk > 0}
          hint="Due within 24 hours"
          to="/cases?sla=risk"
        />
        <StatCard
          label="Alerts to triage"
          value={metrics.untriaged}
          icon={AlertTriangle}
          tone="warning"
          hint={metrics.staleAlerts > 0 ? `${metrics.staleAlerts} waiting over 24h` : 'None waiting over 24h'}
          to="/alerts"
        />
        <StatCard
          label="Due today"
          value={metrics.dueToday}
          icon={CheckSquare}
          tone="primary"
          hint="Open tasks"
          to="/tasks"
        />
        <StatCard
          label="Overdue"
          value={metrics.overdue}
          icon={AlertCircle}
          tone="danger"
          emphasize={metrics.overdue > 0}
          hint="Past due date"
          to="/tasks?view=overdue"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          title="Active incidents"
          icon={Briefcase}
          action={{ label: 'All cases', to: '/cases' }}
          className="xl:col-span-2"
        >
          {incidents.length === 0 ? (
            <EmptyState icon={Briefcase} title="No open cases" compact />
          ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <caption className="sr-only">Open cases, most at risk first</caption>
                <thead>
                  <tr>
                    <th scope="col">Client</th>
                    <th scope="col">Incident</th>
                    <th scope="col">Severity</th>
                    <th scope="col">Status</th>
                    <th scope="col">SLA</th>
                    <th scope="col" className="hidden md:table-cell">
                      Owner
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {incidents.map((c) => (
                    <tr key={c.id} data-clickable="true" className="relative">
                      <td className="font-medium">
                        <Link
                          to={`/cases/${c.id}`}
                          className="row-link focus-visible:underline focus-visible:outline-none"
                        >
                          {c.clientName}
                        </Link>
                      </td>
                      <td className="text-muted-foreground">
                        {c.incidentType}
                        {isBreached(c) && (
                          <span className="ml-2">
                            <Tag tone="red">
                              {c.hoursUsed} of {BENCHMARK_HOURS} h · Breached
                            </Tag>
                          </span>
                        )}
                      </td>
                      <td>
                        <SeverityBadge severity={c.severity} />
                      </td>
                      <td>
                        <CaseStatusBadge status={c.status} />
                      </td>
                      <td>
                        <SlaIndicator caseItem={c} compact />
                      </td>
                      <td className="hidden text-muted-foreground md:table-cell">{firstName(c.owner)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel title="Needs attention" icon={Sparkles}>
          {queue.length === 0 ? (
            <EmptyState icon={CheckSquare} title="All caught up" description="Nothing is overdue or at risk." compact />
          ) : (
            <ol className="divide-y divide-border/60">
              {queue.map((item, i) => (
                <li key={`${item.kind}-${item.id}`}>
                  <Link to={item.link} className={cn(rowButton, 'group')}>
                    <span
                      aria-hidden
                      className={cn(
                        'tabular mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-2xs font-semibold',
                        item.urgency === 'critical'
                          ? 'bg-destructive/10 text-destructive'
                          : 'bg-warning/10 text-warning',
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {item.urgency === 'critical' && <span className="sr-only">Critical: </span>}
                        {item.title}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {item.kind}
                        {item.clientName && ` · ${item.clientName}`}
                      </span>
                      <span
                        className={cn(
                          'mt-1 block text-xs font-medium',
                          item.urgency === 'critical' ? 'text-destructive' : 'text-warning',
                        )}
                      >
                        {item.reason}
                      </span>
                    </span>
                    <ArrowRight
                      className="mt-1 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <InsightsPanel />

        <Panel title="Recent alerts" icon={AlertTriangle} action={{ label: 'Inbox', to: '/alerts' }}>
          <ul className="divide-y divide-border/60">
            {alerts.map((a) => (
              <li key={a.id}>
                <Link to={`/alerts?open=${a.id}`} className={rowButton}>
                  <span
                    aria-hidden
                    className={cn(
                      'mt-1.5 size-2 shrink-0 rounded-full',
                      a.severity === 'High' ? 'bg-destructive' : a.severity === 'Medium' ? 'bg-warning' : 'bg-success',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      <span className="sr-only">{a.severity} severity: </span>
                      {a.title}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {a.clientName ?? 'Unlinked'} · {timeAgo(a.receivedAt)}
                    </span>
                  </span>
                  {a.status === 'New' && <Tag tone="primary">New</Tag>}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Waiting on documents" icon={FileText}>
          {docs.length === 0 ? (
            <EmptyState icon={FileText} title="No outstanding requests" compact />
          ) : (
            <ul className="divide-y divide-border/60">
              {docs.map((d) => (
                <li key={d.id}>
                  <Link
                    to={d.caseId ? `/cases/${d.caseId}?tab=documents` : `/clients?focus=${d.clientId}`}
                    className={cn(rowButton, 'items-center justify-between')}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{d.type}</span>
                      <span className="block truncate text-xs text-muted-foreground">{d.clientName}</span>
                    </span>
                    <span
                      className={cn(
                        'tabular shrink-0 text-xs font-medium',
                        d.days > 5 ? 'text-destructive' : 'text-muted-foreground',
                      )}
                    >
                      {d.days}d waiting
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Check-ins and dates" icon={CalendarClock} action={{ label: 'Templates', to: '/templates' }}>
          {checkIns.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No check-ins due this week" compact />
          ) : (
            <ul className="divide-y divide-border/60">
              {checkIns.map((c) => (
                <li key={c.id}>
                  <Link to={`/clients?focus=${c.clientId}`} className={cn(rowButton, 'items-center justify-between')}>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{c.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {c.what} · {c.how}
                      </span>
                    </span>
                    {dayChip(c.daysUntil)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Renewals due" icon={CalendarClock} action={{ label: 'Clients', to: '/clients' }}>
          {renewals.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No contracts in their renewal window" compact />
          ) : (
            <ul className="divide-y divide-border/60">
              {renewals.map(({ c, r }) => (
                <li key={c.id}>
                  <Link to={`/clients?focus=${c.id}`} className={cn(rowButton, 'items-center justify-between')}>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{c.householdName ?? c.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {c.contract?.billing} billing · {c.contract?.renewalNoticeDays ?? 90}-day renewal
                      </span>
                    </span>
                    <span
                      className={cn(
                        'tabular shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                        r.daysLeft <= 0
                          ? 'bg-destructive/10 text-destructive'
                          : r.daysLeft <= 30
                            ? 'bg-warning/10 text-warning'
                            : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {r.daysLeft < 0 ? `ended ${-r.daysLeft}d ago` : `ends in ${r.daysLeft}d`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

export default function ControlCenterPage() {
  const user = useCurrentUser();
  const workspace = useWorkspace();
  const summary = workspace.data ? todaySummary(controlCenterMetrics(workspace.data)) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={longDate(new Date())}
        title={`${greeting()}, ${firstName(user.name)}`}
        documentTitle="Control Center"
        description={workspace.data ? (summary ?? 'Nothing urgent right now. Nice.') : 'Loading today’s priorities…'}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/ai">
                <MessageSquare aria-hidden /> Ask Atlas
              </Link>
            </Button>
            <Button asChild>
              <Link to="/cases?new=1">
                <Plus aria-hidden /> New case
              </Link>
            </Button>
          </>
        }
      />
      <QueryState query={workspace} loading={<PageSkeleton label="Loading the Control Center" />}>
        {(w) => <Dashboard w={w} />}
      </QueryState>
    </div>
  );
}
