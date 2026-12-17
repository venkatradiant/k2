import { CheckCircle2, ChevronDown, Circle, ListChecks, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { PriorityBadge, TaskStatusBadge } from '@/components/status/StatusBadges';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/Menu';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { SegmentedControl } from '@/components/ui/Tabs';
import { TASK_STATUSES } from '@/data/schemas/entities';
import { groupTasks, taskViews, type TaskView } from '@/domain/tasks';
import { useCurrentUser } from '@/features/auth/authContext';
import { useCreateParam } from '@/hooks/useSearchParam';
import { useSetTaskStatus } from '@/services/api/mutations';
import { useTasks } from '@/services/api/queries';
import type { Task, TaskStatus } from '@/types/domain';
import { cn } from '@/utils/cn';
import { firstName, shortDate, timeUntil } from '@/utils/format';
import { TaskFormDialog } from './TaskFormDialog';

const VIEW_IDS: readonly TaskView[] = ['mine', 'all', 'overdue', 'blocked', 'done'];
const isView = (v: string | null): v is TaskView => v !== null && (VIEW_IDS as readonly string[]).includes(v);

function TaskBoard({ tasks, onCreate }: { tasks: Task[]; onCreate: () => void }) {
  const user = useCurrentUser();
  const [params] = useSearchParams();
  const initial = params.get('view');
  const [view, setView] = useState<TaskView>(isView(initial) ? initial : 'mine');
  const [query, setQuery] = useState('');
  const setStatus = useSetTaskStatus();

  const views = useMemo(() => taskViews(user.name), [user.name]);
  const counts = useMemo(
    () => Object.fromEntries(views.map((v) => [v.id, tasks.filter(v.match).length])) as Record<TaskView, number>,
    [views, tasks],
  );
  const groups = useMemo(
    () => groupTasks(tasks, { view, query, currentUserName: user.name }),
    [tasks, view, query, user.name],
  );
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const changeStatus = (t: Task, status: TaskStatus) => {
    const previous = t.status;
    setStatus.mutate(
      { id: t.id, status },
      {
        onSuccess: () => {
          if (status === 'Done')
            toast.success('Task completed', {
              action: {
                label: 'Undo',
                onClick: () => {
                  setStatus.mutate({ id: t.id, status: previous });
                },
              },
            });
        },
      },
    );
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          label="Task view"
          value={view}
          onChange={setView}
          options={views.map((v) => ({ id: v.id, label: v.label, count: counts[v.id], alert: v.id === 'overdue' }))}
        />
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            className="pl-9"
          />
        </div>
      </div>

      {total === 0 ? (
        <div className="surface">
          <EmptyState
            icon={ListChecks}
            title={view === 'mine' ? 'Nothing on your plate' : 'No tasks here'}
            description={
              query ? 'Try a different search.' : view === 'overdue' ? 'Everything is on schedule.' : undefined
            }
            action={
              <Button size="sm" variant="outline" onClick={onCreate}>
                <Plus aria-hidden /> New task
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(({ bucket, items }) => (
            <section key={bucket} aria-labelledby={`bucket-${bucket}`} className="surface overflow-hidden">
              <h2
                id={`bucket-${bucket}`}
                className={cn(
                  'flex items-center gap-2 border-b border-border/70 bg-muted/30 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.06em]',
                  bucket === 'Overdue' ? 'text-destructive' : 'text-muted-foreground',
                )}
              >
                {bucket}
                <span className="tabular font-medium normal-case tracking-normal">· {items.length}</span>
              </h2>
              <ul className="divide-y divide-border/60">
                {items.map((t) => {
                  const done = t.status === 'Done';
                  const due = t.dueDate ? timeUntil(t.dueDate) : null;
                  return (
                    <li
                      key={t.id}
                      className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          changeStatus(t, done ? 'Todo' : 'Done');
                        }}
                        aria-label={`${done ? 'Mark as not done' : 'Mark as done'}: ${t.title}`}
                        aria-pressed={done}
                        className="focus-ring shrink-0 rounded-full"
                      >
                        {done ? (
                          <CheckCircle2 className="size-5 text-success" aria-hidden />
                        ) : (
                          <Circle
                            className="size-5 text-muted-foreground/70 transition-colors group-hover:text-primary"
                            aria-hidden
                          />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate text-sm font-medium', done && 'text-muted-foreground line-through')}>
                          {t.title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {t.caseId ? (
                            <Link
                              to={`/cases/${t.caseId}`}
                              className="rounded hover:text-foreground hover:underline focus-visible:underline focus-visible:outline-none"
                            >
                              {t.clientName ?? 'Linked case'}
                            </Link>
                          ) : (
                            (t.clientName ?? 'No case')
                          )}
                          {' · '}
                          {view === 'mine' ? 'You' : firstName(t.owner)}
                          {t.status === 'Blocked' && t.blockedReason && (
                            <span className="text-destructive"> · {t.blockedReason}</span>
                          )}
                        </p>
                      </div>
                      {due && !done && (
                        <span
                          className={cn(
                            'tabular hidden w-24 text-right text-xs sm:block',
                            due.overdue ? 'font-medium text-destructive' : 'text-muted-foreground',
                          )}
                          title={t.dueDate?.toLocaleString()}
                        >
                          {due.overdue || due.hours < 24 ? due.label : t.dueDate && shortDate(t.dueDate)}
                        </span>
                      )}
                      <div className="hidden md:block">
                        <PriorityBadge priority={t.priority} />
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          className="focus-ring flex items-center gap-0.5 rounded-full"
                          aria-label={`Status: ${t.status}. Change status of ${t.title}`}
                        >
                          <TaskStatusBadge status={t.status} />
                          <ChevronDown className="size-3 text-muted-foreground" aria-hidden />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {TASK_STATUSES.map((s) => (
                            <DropdownMenuItem
                              key={s}
                              disabled={s === t.status}
                              onSelect={() => {
                                changeStatus(t, s);
                              }}
                            >
                              {s}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

export default function TasksPage() {
  const tasks = useTasks();
  const [createOpen, setCreateOpen] = useCreateParam();
  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks"
        description="What needs doing, grouped by when it’s due."
        actions={
          <Button
            onClick={() => {
              setCreateOpen(true);
            }}
          >
            <Plus aria-hidden /> New task
          </Button>
        }
      />
      <QueryState query={tasks} loading={<PageSkeleton label="Loading tasks" />}>
        {(data) => (
          <TaskBoard
            tasks={data}
            onCreate={() => {
              setCreateOpen(true);
            }}
          />
        )}
      </QueryState>
      <TaskFormDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
