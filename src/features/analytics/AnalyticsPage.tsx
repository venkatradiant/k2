// Analytics uses the same panels, tags and colours as the Control Center.
// Bars are neutral; colour appears only where it carries a status.
import {
  AlertTriangle,
  Briefcase,
  CalendarClock,
  CheckSquare,
  Hourglass,
  Layers,
  PhoneCall,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/common/PageHeader';
import { Panel } from '@/components/common/Panel';
import { StatCard } from '@/components/common/StatCard';
import { EmptyState, QueryState } from '@/components/common/States';
import { benchmarkFill } from '@/components/status/statusStyles';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { computeAnalytics, percentOf, type Analytics, type BarRow, type BarTone } from '@/domain/analytics';
import { BENCHMARK_HOURS, IDENTITY_THEFT_STEPS } from '@/domain/journeys';
import { combineQueries } from '@/services/api/useWorkspace';
import { useAlerts, useCases, useClients, useTasks } from '@/services/api/queries';
import { cn } from '@/utils/cn';

const fill: Record<BarTone, string> = {
  neutral: 'bg-foreground/55',
  danger: 'bg-destructive',
  warning: 'bg-warning',
  success: 'bg-success',
};
const tagTone = {
  'On track': 'bg-success/10 text-success',
  'At risk': 'bg-warning/10 text-warning',
  Breached: 'bg-destructive/10 text-destructive',
} as const;

function BarList({ rows, empty, label }: { rows: BarRow[]; empty: string; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.every((r) => r.value === 0))
    return <p className="px-4 py-8 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-3.5 p-4" aria-label={label}>
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-muted-foreground">{r.label}</span>
            <span className="tabular font-medium">
              {r.value}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">{percentOf(r.value, rows)}%</span>
            </span>
          </div>
          <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full', fill[r.tone ?? 'neutral'])}
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Report({ d }: { d: Analytics }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <StatCard
          label="Open cases"
          value={d.openCases}
          icon={Briefcase}
          hint={`${d.totalCases} in total`}
          to="/cases"
        />
        <StatCard
          label="Over 200 hours"
          value={d.breached}
          icon={Hourglass}
          tone={d.breached > 0 ? 'danger' : 'neutral'}
          emphasize={d.breached > 0}
          hint={`of ${d.recovery.length} recovery cases`}
        />
        <StatCard
          label="Alerts to triage"
          value={d.untriaged}
          icon={AlertTriangle}
          hint={`${d.totalAlerts} received`}
          to="/alerts"
        />
        <StatCard
          label="Late touchpoints"
          value={d.touchpointGaps}
          icon={PhoneCall}
          tone={d.touchpointGaps > 0 ? 'warning' : 'neutral'}
          hint="Over 90 days silent"
          to="/clients"
        />
        <StatCard label="Renewals due" value={d.renewalsDue} icon={CalendarClock} hint="Within 90 days" to="/clients" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          title="200-hour benchmark"
          hint="open recovery cases"
          icon={Hourglass}
          action={{ label: 'All cases', to: '/cases' }}
          className="xl:col-span-2"
          footer="Hours are sample values. How the 200 hours are counted is not yet confirmed."
        >
          {d.recovery.length === 0 ? (
            <EmptyState icon={Hourglass} title="No open recovery cases" compact />
          ) : (
            <ul className="divide-y divide-border/60">
              {d.recovery.map(({ case: c, hours, state }) => (
                <li key={c.id}>
                  <Link
                    to={`/cases/${c.id}`}
                    className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none"
                  >
                    <span className="w-28 shrink-0 sm:w-40">
                      <span className="block truncate text-sm font-medium">{c.clientName}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        Step {c.step ?? 1} of {IDENTITY_THEFT_STEPS.length}
                      </span>
                    </span>
                    <span aria-hidden className="relative block h-2 min-w-0 flex-1 rounded-full bg-muted">
                      <span
                        className={cn('absolute inset-y-0 left-0 rounded-full', benchmarkFill[state])}
                        style={{ width: `${Math.min(100, (hours / BENCHMARK_HOURS) * 100)}%` }}
                      />
                    </span>
                    <span className="tabular w-24 shrink-0 text-right text-sm font-medium">
                      {hours} <span className="font-normal text-muted-foreground">/ {BENCHMARK_HOURS} h</span>
                    </span>
                    <span
                      className={cn(
                        'w-20 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-medium',
                        tagTone[state],
                      )}
                    >
                      {state}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Open cases by journey" icon={Layers}>
          <BarList rows={d.byJourney} empty="No open cases" label="Open cases by journey" />
        </Panel>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Panel title="Cases by status" icon={Briefcase}>
          <BarList rows={d.byStatus} empty="No cases" label="Cases by status" />
        </Panel>
        <Panel title="Open cases by severity" icon={AlertTriangle}>
          <BarList rows={d.bySeverity} empty="No open cases" label="Open cases by severity" />
        </Panel>
        <Panel title="Alerts by type" icon={AlertTriangle}>
          <BarList rows={d.alertsByType} empty="No alerts" label="Alerts by type" />
        </Panel>
        <Panel title="Open tasks by owner" icon={d.openTasksByOwner.length > 1 ? Users : CheckSquare}>
          <BarList rows={d.openTasksByOwner} empty="No open tasks" label="Open tasks by owner" />
        </Panel>
      </div>
    </>
  );
}

export default function AnalyticsPage() {
  const query = combineQueries({ cases: useCases(), alerts: useAlerts(), tasks: useTasks(), clients: useClients() });
  const data = query.data;
  const analytics = useMemo(() => (data ? computeAnalytics(data) : undefined), [data]);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Caseload, client engagement and workload. For today's priorities, use the Control Center."
      />
      <QueryState query={{ ...query, data: analytics }} loading={<PageSkeleton label="Loading analytics" />}>
        {(d) => <Report d={d} />}
      </QueryState>
    </div>
  );
}
