import { Briefcase, Download, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { BenchmarkBar, CaseStatusBadge, SeverityBadge, SlaIndicator } from '@/components/status/StatusBadges';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/Menu';
import { SimpleSelect } from '@/components/ui/Select';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { SegmentedControl } from '@/components/ui/Tabs';
import { CASE_VIEWS, filterCases, type CaseFilters } from '@/domain/cases';
import { currentStep, stepsFor } from '@/domain/journeys';
import { useCreateParam, useSearchParam } from '@/hooks/useSearchParam';
import { useCases } from '@/services/api/queries';
import type { Case, Journey, Severity } from '@/types/domain';
import { exportCsv, openPrintable, tableHtml } from '@/utils/export';
import { timeAgo } from '@/utils/format';
import { CaseFormDialog } from './components/CaseFormDialog';

const TITLE = 'Cases';
const DESCRIPTION = 'Incidents from open to close, sorted by what’s most at risk.';

interface TableProps {
  cases: Case[];
  filtered: Case[];
  filters: CaseFilters;
  setFilter: <K extends keyof CaseFilters>(key: K, value: CaseFilters[K]) => void;
  clearFilters: () => void;
  onCreate: () => void;
}

function CasesTable({ cases, filtered, filters, setFilter, clearFilters, onCreate }: TableProps) {
  const counts = useMemo(
    () => Object.fromEntries(CASE_VIEWS.map((v) => [v.id, cases.filter(v.match).length])),
    [cases],
  );
  const filtersActive =
    filters.query !== '' || filters.severity !== 'all' || filters.journey !== 'all' || filters.slaOnly;

  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border/70 p-3">
        <SegmentedControl
          label="Case view"
          value={filters.view}
          onChange={(v) => {
            setFilter('view', v);
          }}
          options={CASE_VIEWS.map((v) => ({ id: v.id, label: v.label, count: counts[v.id] ?? 0 }))}
        />
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search cases"
            placeholder="Search client, incident, owner…"
            value={filters.query}
            onChange={(e) => {
              setFilter('query', e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <SimpleSelect<Severity | 'all'>
          aria-label="Filter by severity"
          className="w-[150px]"
          value={filters.severity}
          onValueChange={(v) => {
            setFilter('severity', v);
          }}
          options={[{ value: 'all', label: 'Any severity' }, 'High', 'Medium', 'Low']}
        />
        <SimpleSelect<Journey | 'all'>
          aria-label="Filter by journey"
          className="w-[170px]"
          value={filters.journey}
          onValueChange={(v) => {
            setFilter('journey', v);
          }}
          options={[{ value: 'all', label: 'All journeys' }, 'Pre-Victim', 'Identity Theft']}
        />
        {filters.slaOnly && (
          <span className="inline-flex h-9 items-center rounded-md bg-destructive/10 px-3 text-xs font-medium text-destructive">
            SLA at risk only
          </span>
        )}
        {filtersActive && (
          <Button variant="ghost" size="sm" className="h-9 text-muted-foreground" onClick={clearFilters}>
            <X aria-hidden /> Clear
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={cases.length === 0 ? 'No cases yet' : 'No cases match'}
          description={
            cases.length === 0
              ? 'Open a case from an alert or start one here.'
              : 'Try another view or clear the filters.'
          }
          action={
            cases.length === 0 ? (
              <Button size="sm" onClick={onCreate}>
                <Plus aria-hidden /> New case
              </Button>
            ) : filtersActive ? (
              <Button size="sm" variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <caption className="sr-only">Cases, most at risk first</caption>
            <thead>
              <tr>
                <th scope="col">Client · Incident</th>
                <th scope="col">Journey · Step</th>
                <th scope="col">Severity</th>
                <th scope="col">Status</th>
                <th scope="col">SLA</th>
                <th scope="col" className="hidden md:table-cell">
                  Owner
                </th>
                <th scope="col" className="hidden lg:table-cell">
                  Updated
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} data-clickable="true" className="relative">
                  <td className="max-w-[360px]">
                    <Link
                      to={`/cases/${c.id}`}
                      className="row-link block truncate font-medium focus-visible:underline focus-visible:outline-none"
                    >
                      {c.clientName}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {c.incidentType}
                      {c.summary && ` — ${c.summary}`}
                    </p>
                  </td>
                  <td className="whitespace-nowrap">
                    {c.journey ? (
                      <>
                        <p className="text-sm font-medium">{c.journey}</p>
                        <p className="text-xs text-muted-foreground">
                          Step {c.step ?? 1} of {stepsFor(c.journey).length} · {currentStep(c)?.name}
                        </p>
                        {c.journey === 'Identity Theft' && c.status !== 'Closed' && (
                          <BenchmarkBar hoursUsed={c.hoursUsed ?? 0} className="mt-1.5 w-44" />
                        )}
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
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
                  <td className="hidden text-muted-foreground md:table-cell">{c.owner}</td>
                  <td className="tabular hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                    {timeAgo(c.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function CasesPage() {
  const navigate = useNavigate();
  const cases = useCases();
  const [createOpen, setCreateOpen] = useCreateParam();
  const [sla, setSla] = useSearchParam('sla');
  const slaOnly = sla === 'risk';
  const [state, setState] = useState<Omit<CaseFilters, 'slaOnly'>>({
    view: slaOnly ? 'all' : 'active',
    query: '',
    severity: 'all',
    journey: 'all',
  });
  const filters: CaseFilters = { ...state, slaOnly };
  const filtered = useMemo(() => filterCases(cases.data ?? [], { ...state, slaOnly }), [cases.data, state, slaOnly]);

  const setFilter = <K extends keyof CaseFilters>(key: K, value: CaseFilters[K]) => {
    if (key === 'slaOnly') setSla(value ? 'risk' : null);
    else setState((s) => ({ ...s, [key]: value }));
  };
  const clearFilters = () => {
    setState((s) => ({ ...s, query: '', severity: 'all', journey: 'all' }));
    if (slaOnly) setSla(null);
  };

  const exportRows = () => {
    exportCsv(
      filtered.map((c) => ({
        client: c.clientName,
        incident: c.incidentType,
        status: c.status,
        severity: c.severity,
        owner: c.owner,
        created: c.createdAt.toISOString(),
      })),
      'cases-export',
    );
    toast.success(`Exported ${filtered.length} cases`);
  };
  const printRows = () => {
    const ok = openPrintable(
      'Cases report',
      tableHtml(
        'Cases',
        ['Client', 'Incident', 'Status', 'Severity', 'Owner', 'Created'],
        filtered.map((c) => [
          c.clientName,
          c.incidentType,
          c.status,
          c.severity,
          c.owner,
          c.createdAt.toLocaleDateString(),
        ]),
      ),
    );
    if (!ok) toast.error('Allow pop-ups for this site to open the printable report.');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={TITLE}
        description={DESCRIPTION}
        actions={
          <>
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
            <Button
              onClick={() => {
                setCreateOpen(true);
              }}
            >
              <Plus aria-hidden /> New case
            </Button>
          </>
        }
      />
      <QueryState query={cases} loading={<PageSkeleton label="Loading cases" />}>
        {(data) => (
          <CasesTable
            cases={data}
            filtered={filtered}
            filters={filters}
            setFilter={setFilter}
            clearFilters={clearFilters}
            onCreate={() => {
              setCreateOpen(true);
            }}
          />
        )}
      </QueryState>
      <CaseFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(id) => void navigate(`/cases/${id}`)}
      />
    </div>
  );
}
