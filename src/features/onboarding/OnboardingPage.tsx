import { CheckCircle2, Circle, ClipboardList } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useOnboarding } from '@/services/api/queries';
import { cn } from '@/utils/cn';
import { initials, shortDate } from '@/utils/format';

export default function OnboardingPage() {
  const onboarding = useOnboarding();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding"
        description="New clients moving through the 5-step Pre-Victim Onboarding process. The next open step is highlighted."
      />
      <QueryState query={onboarding} loading={<PageSkeleton label="Loading onboarding" />}>
        {(list) =>
          list.length === 0 ? (
            <div className="surface">
              <EmptyState icon={ClipboardList} title="No clients onboarding" />
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {list.map((o) => {
                const done = o.items.filter((i) => i.completed).length;
                const pct = o.items.length ? Math.round((done / o.items.length) * 100) : 0;
                const nextId = o.items.find((i) => !i.completed)?.id;
                return (
                  <section key={o.id} aria-labelledby={`onb-${o.id}`} className="surface p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 id={`onb-${o.id}`} className="font-semibold">
                          {o.clientName}
                        </h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Started {shortDate(o.startedAt)} · {o.assignedTo}
                        </p>
                      </div>
                      <span
                        aria-hidden
                        className="flex size-8 items-center justify-center rounded-full bg-muted text-2xs font-semibold text-muted-foreground"
                        title={o.assignedTo}
                      >
                        {initials(o.assignedTo)}
                      </span>
                    </div>
                    <div className="mt-4 flex items-center gap-3">
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                        role="progressbar"
                        aria-label={`${o.clientName} onboarding progress`}
                        aria-valuemin={0}
                        aria-valuemax={o.items.length}
                        aria-valuenow={done}
                        aria-valuetext={`${done} of ${o.items.length} steps complete`}
                      >
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            pct === 100 ? 'bg-success' : 'bg-primary',
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span aria-hidden className="tabular text-xs font-medium text-muted-foreground">
                        {done}/{o.items.length}
                      </span>
                    </div>
                    <ol className="mt-4 space-y-1">
                      {o.items.map((i) => {
                        const isNext = i.id === nextId;
                        return (
                          <li
                            key={i.id}
                            aria-current={isNext ? 'step' : undefined}
                            className={cn(
                              'flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm',
                              isNext && 'bg-primary/5 ring-1 ring-inset ring-primary/15',
                            )}
                          >
                            {i.completed ? (
                              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
                            ) : (
                              <Circle
                                className={cn('size-4 shrink-0', isNext ? 'text-primary' : 'text-muted-foreground/60')}
                                aria-hidden
                              />
                            )}
                            <span className={cn(i.completed && 'text-muted-foreground', isNext && 'font-medium')}>
                              {i.title}
                              <span className="sr-only">{i.completed ? ' (complete)' : isNext ? ' (next)' : ''}</span>
                            </span>
                            {isNext && (
                              <span
                                aria-hidden
                                className="ml-auto text-2xs font-semibold uppercase tracking-wide text-primary"
                              >
                                Next
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                );
              })}
            </div>
          )
        }
      </QueryState>
    </div>
  );
}
