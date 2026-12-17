import { Download, Eye, ScrollText, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/Menu';
import { SimpleSelect } from '@/components/ui/Select';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useAuditLog } from '@/services/api/queries';
import type { AuditLogEntry } from '@/types/domain';
import { cn } from '@/utils/cn';
import { exportCsv, openPrintable, tableHtml } from '@/utils/export';
import { dateTime, initials } from '@/utils/format';
import { AUDIT_FILTERS, dayLabel, filterAuditLog, groupByDay, type AuditFilter } from './auditLog';

function AuditList({ filtered }: { filtered: AuditLogEntry[] }) {
  const groups = useMemo(() => groupByDay(filtered, dayLabel), [filtered]);
  if (filtered.length === 0)
    return (
      <div className="surface">
        <EmptyState icon={ScrollText} title="No events match" />
      </div>
    );
  return (
    <div className="space-y-5">
      {groups.map(([day, list]) => (
        <section key={day} aria-labelledby={`day-${day}`} className="surface overflow-hidden">
          <h2
            id={`day-${day}`}
            className="border-b border-border/70 bg-muted/30 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground"
          >
            {day}
          </h2>
          <ul className="divide-y divide-border/60">
            {list.map((e) => {
              const reveal = e.action.toLowerCase().includes('reveal');
              return (
                <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                  <span
                    aria-hidden
                    className={cn(
                      'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-2xs font-semibold',
                      reveal ? 'bg-warning/10 text-warning' : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {reveal ? <Eye className="size-3.5" /> : initials(e.userName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-medium">{e.userName}</span> <span className="text-muted-foreground">·</span>{' '}
                      {e.action}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{e.details}</p>
                  </div>
                  <time dateTime={e.timestamp.toISOString()} className="tabular shrink-0 text-xs text-muted-foreground">
                    {dateTime(e.timestamp)}
                  </time>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function AuditLogPage() {
  const audit = useAuditLog();
  const [filter, setFilter] = useState<AuditFilter>('all');
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => filterAuditLog(audit.data ?? [], filter, query), [audit.data, filter, query]);

  const exportRows = () => {
    exportCsv(
      filtered.map((e) => ({
        timestamp: e.timestamp.toISOString(),
        user: e.userName,
        action: e.action,
        details: e.details,
      })),
      'audit-log',
    );
    toast.success('Audit log exported');
  };
  const printRows = () => {
    const ok = openPrintable(
      'Audit log',
      tableHtml(
        'Audit Log Entries',
        ['Timestamp', 'User', 'Action', 'Details'],
        filtered.map((e) => [e.timestamp.toLocaleString(), e.userName, e.action, e.details || '-']),
      ),
    );
    if (!ok) toast.error('Allow pop-ups for this site to open the printable report.');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit log"
        description="Every meaningful action, who did it, and when. Read-only."
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={filtered.length === 0}>
                <Download aria-hidden /> Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={exportRows}>CSV</DropdownMenuItem>
              <DropdownMenuItem onSelect={printRows}>Printable PDF</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search the audit log"
            placeholder="Search actions, people, details…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <SimpleSelect<AuditFilter>
          aria-label="Filter by action"
          className="w-[190px]"
          value={filter}
          onValueChange={setFilter}
          options={AUDIT_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
        />
        {audit.data && (
          <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
            {filtered.length} events
          </span>
        )}
      </div>
      <QueryState query={audit} loading={<PageSkeleton label="Loading the audit log" />}>
        {() => <AuditList filtered={filtered} />}
      </QueryState>
    </div>
  );
}
