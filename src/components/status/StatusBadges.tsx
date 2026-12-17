import { Clock } from 'lucide-react';
import { Pill, type Tone } from '@/components/ui/Pill';
import { Tooltip } from '@/components/ui/Menu';
import { BENCHMARK_HOURS, benchmarkState, type BenchmarkState } from '@/domain/journeys';
import type {
  AlertStatus,
  Case,
  CaseStatus,
  ConfidenceLevel,
  DocumentStatus,
  Severity,
  SlaRisk,
  TaskPriority,
  TaskStatus,
} from '@/types/domain';
import { cn } from '@/utils/cn';
import { benchmarkFill } from './statusStyles';
import { timeUntil } from '@/utils/format';

const severityTone: Record<Severity, Tone> = { High: 'red', Medium: 'amber', Low: 'green' };
export const SeverityBadge = ({ severity }: { severity: Severity }) => (
  <Pill tone={severityTone[severity]}>
    <span className="sr-only">Severity: </span>
    {severity}
  </Pill>
);

const caseStatusTone: Record<CaseStatus, Tone> = {
  Open: 'blue',
  Monitoring: 'violet',
  'Waiting on Client': 'amber',
  'Waiting on Vendor': 'amber',
  Closed: 'gray',
};
export const CaseStatusBadge = ({ status }: { status: CaseStatus }) => (
  <Pill tone={caseStatusTone[status]}>{status}</Pill>
);

const alertStatusTone: Record<AlertStatus, Tone> = {
  New: 'blue',
  Triaged: 'amber',
  Linked: 'green',
  Dismissed: 'gray',
};
export const AlertStatusBadge = ({ status }: { status: AlertStatus }) => (
  <Pill tone={alertStatusTone[status]}>{status}</Pill>
);

const taskStatusTone: Record<TaskStatus, Tone> = { Todo: 'gray', 'In Progress': 'blue', Blocked: 'red', Done: 'green' };
export const TaskStatusBadge = ({ status }: { status: TaskStatus }) => (
  <Pill tone={taskStatusTone[status]}>{status}</Pill>
);

const priorityTone: Record<TaskPriority, Tone> = { Urgent: 'red', High: 'amber', Medium: 'blue', Low: 'gray' };
export const PriorityBadge = ({ priority }: { priority: TaskPriority }) => (
  <Pill tone={priorityTone[priority]} dot={false}>
    <span className="sr-only">Priority: </span>
    {priority}
  </Pill>
);

const documentTone: Record<DocumentStatus, Tone> = {
  Verified: 'green',
  Received: 'blue',
  Notarized: 'blue',
  Requested: 'amber',
  'Not Applicable': 'gray',
};
export const DocumentStatusBadge = ({ status }: { status: DocumentStatus }) => (
  <Pill tone={documentTone[status]}>{status}</Pill>
);

const confidenceTone: Record<ConfidenceLevel, Tone> = { High: 'green', Medium: 'amber', Low: 'red' };
export function ConfidenceBadge({ confidence }: { confidence: ConfidenceLevel }) {
  return (
    <Tooltip content="How clean and complete the source data looks. Low confidence needs human review.">
      <button
        type="button"
        className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Pill tone={confidenceTone[confidence]} dot={false} className="cursor-help">
          <span className="sr-only">Confidence: </span>
          {confidence}
        </Pill>
      </button>
    </Tooltip>
  );
}

const slaCopy: Record<SlaRisk, string> = { risk: 'At risk', warning: 'Approaching', safe: 'On track' };
const slaText: Record<SlaRisk, string> = { risk: 'text-destructive', warning: 'text-warning', safe: 'text-success' };

/** SLA status with the actual countdown when a deadline exists. */
export function SlaIndicator({
  caseItem,
  compact,
}: {
  caseItem: Pick<Case, 'slaRisk' | 'slaDeadline' | 'status'>;
  compact?: boolean;
}) {
  if (caseItem.status === 'Closed')
    return (
      <span className="text-xs text-muted-foreground">
        <span aria-hidden>—</span>
        <span className="sr-only">No SLA (closed)</span>
      </span>
    );
  const due = caseItem.slaDeadline ? timeUntil(caseItem.slaDeadline) : null;
  const copy = slaCopy[caseItem.slaRisk];
  const label = compact ? (due?.label ?? copy) : due ? `${copy} · ${due.label}` : copy;
  return (
    <span
      className={cn('tabular inline-flex items-center gap-1.5 text-xs font-medium', slaText[caseItem.slaRisk])}
      title={
        caseItem.slaDeadline
          ? `SLA ${copy.toLowerCase()} — due ${caseItem.slaDeadline.toLocaleString()}`
          : `SLA ${copy.toLowerCase()}`
      }
    >
      <Clock className="size-3.5" aria-hidden />
      <span className="sr-only">SLA {copy.toLowerCase()}: </span>
      {label}
    </span>
  );
}

const benchmarkTone: Record<BenchmarkState, Tone> = { 'On track': 'green', 'At risk': 'amber', Breached: 'red' };

/** Hours used against the 200-hour recovery benchmark. */
export function BenchmarkBar({ hoursUsed, className }: { hoursUsed: number; className?: string }) {
  const state = benchmarkState(hoursUsed);
  const pct = Math.min(100, Math.round((hoursUsed / BENCHMARK_HOURS) * 100));
  return (
    <div className={cn('w-full', className)}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="tabular font-medium">
          {hoursUsed} of {BENCHMARK_HOURS} h
        </span>
        <Pill tone={benchmarkTone[state]}>{state}</Pill>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-label="Benchmark hours used"
        aria-valuemin={0}
        aria-valuemax={BENCHMARK_HOURS}
        aria-valuenow={Math.min(hoursUsed, BENCHMARK_HOURS)}
        aria-valuetext={`${hoursUsed} of ${BENCHMARK_HOURS} hours, ${state}`}
      >
        <div className={cn('h-full rounded-full', benchmarkFill[state])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
