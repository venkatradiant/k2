import type { Task, TaskPriority } from '@/types/domain';
import { DAY_MS, type DateLike, isSameDay, ms } from './time';

export const isOverdue = (t: Pick<Task, 'status' | 'dueDate'>, now: DateLike = Date.now()): boolean =>
  t.status !== 'Done' && t.dueDate !== undefined && ms(t.dueDate) < ms(now);

export const TASK_BUCKETS = ['Overdue', 'Today', 'This week', 'Later', 'No due date', 'Completed'] as const;
export type TaskBucket = (typeof TASK_BUCKETS)[number];

export function bucketFor(t: Pick<Task, 'status' | 'dueDate'>, now: DateLike = Date.now()): TaskBucket {
  if (t.status === 'Done') return 'Completed';
  if (!t.dueDate) return 'No due date';
  const due = ms(t.dueDate);
  if (due < ms(now)) return 'Overdue';
  if (isSameDay(due, now)) return 'Today';
  if (due - ms(now) < 7 * DAY_MS) return 'This week';
  return 'Later';
}

export const PRIORITY_RANK: Record<TaskPriority, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

export type TaskView = 'mine' | 'all' | 'overdue' | 'blocked' | 'done';

export function taskViews(currentUserName: string, now: DateLike = Date.now()) {
  return [
    { id: 'mine', label: 'My tasks', match: (t: Task) => t.owner === currentUserName && t.status !== 'Done' },
    { id: 'all', label: 'All open', match: (t: Task) => t.status !== 'Done' },
    { id: 'overdue', label: 'Overdue', match: (t: Task) => isOverdue(t, now) },
    { id: 'blocked', label: 'Blocked', match: (t: Task) => t.status === 'Blocked' },
    { id: 'done', label: 'Done', match: (t: Task) => t.status === 'Done' },
  ] as const satisfies readonly { id: TaskView; label: string; match: (t: Task) => boolean }[];
}

/** Priority first, then nearest due date (no due date last). */
export const compareTasks = (a: Task, b: Task): number =>
  PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
  (a.dueDate ? ms(a.dueDate) : Infinity) - (b.dueDate ? ms(b.dueDate) : Infinity);

export interface TaskGroup {
  bucket: TaskBucket;
  items: Task[];
}

/** Filter by view and search, sort, and group into due-date buckets (empty buckets dropped). */
export function groupTasks(
  tasks: readonly Task[],
  opts: { view: TaskView; query: string; currentUserName: string },
  now: DateLike = Date.now(),
): TaskGroup[] {
  const view = taskViews(opts.currentUserName, now).find((v) => v.id === opts.view);
  const q = opts.query.trim().toLowerCase();
  const list = tasks
    .filter((t) => view?.match(t) ?? true)
    .filter((t) => !q || [t.title, t.owner, t.clientName ?? ''].some((f) => f.toLowerCase().includes(q)))
    .sort(compareTasks);
  const groups = new Map<TaskBucket, Task[]>();
  for (const t of list) {
    const b = bucketFor(t, now);
    groups.set(b, [...(groups.get(b) ?? []), t]);
  }
  return TASK_BUCKETS.flatMap((bucket) => {
    const items = groups.get(bucket);
    return items ? [{ bucket, items }] : [];
  });
}

/** Due date chosen in a date box means 17:00 local on that day. */
export const dueDateFromInput = (value: string): Date => new Date(`${value}T17:00:00`);
