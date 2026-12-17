// Birthdays, other important dates and outreach planned during the contract term.
import type { Client, OutreachPlan } from '@/types/domain';
import { DAY_MS, type DateLike, addMonths, startOfDay, toDate } from './time';

/** Remind the team two weeks ahead, so a card can go in the mail. */
export const DATE_REMINDER_DAYS = 14;

export interface Occurrence {
  next: Date;
  daysUntil: number;
  years: number;
}

/** The next time a yearly date (birthday, anniversary) comes round, counting today. */
export function nextOccurrence(date: DateLike, now: DateLike = Date.now()): Occurrence {
  const d = toDate(date);
  const today = startOfDay(now);
  let next = new Date(today.getFullYear(), d.getMonth(), d.getDate());
  if (next < today) next = new Date(today.getFullYear() + 1, d.getMonth(), d.getDate());
  return {
    next,
    daysUntil: Math.round((next.getTime() - today.getTime()) / DAY_MS),
    years: next.getFullYear() - d.getFullYear(),
  };
}

export interface UpcomingDate extends Occurrence {
  key: string;
  client: Client;
  /** "Birthday" or the label the team gave the date. */
  label: string;
}

/** Birthdays and other important dates coming up within the reminder window (dormant clients excluded). */
export function upcomingDates(
  clients: readonly Client[],
  withinDays = DATE_REMINDER_DAYS,
  now: DateLike = Date.now(),
): UpcomingDate[] {
  const out: UpcomingDate[] = [];
  for (const c of clients) {
    if (c.status === 'Dormant') continue;
    if (c.dateOfBirth) {
      const o = nextOccurrence(c.dateOfBirth, now);
      if (o.daysUntil <= withinDays) out.push({ key: `dob-${c.id}`, client: c, label: 'Birthday', ...o });
    }
    for (const d of c.importantDates ?? []) {
      const o = nextOccurrence(d.date, now);
      if (o.daysUntil <= withinDays) out.push({ key: `${d.id}-${c.id}`, client: c, label: d.label, ...o });
    }
  }
  return out.sort((a, b) => a.daysUntil - b.daysUntil);
}

const MAX_SENDS = 240;

/** Every send date for an outreach plan, from its start until the contract ends (one year if no end). */
export function outreachDates(plan: Pick<OutreachPlan, 'frequency' | 'startDate'>, contractEnd?: DateLike): Date[] {
  const step = plan.frequency === 'Monthly' ? 1 : 3;
  const start = toDate(plan.startDate);
  const end = contractEnd !== undefined ? toDate(contractEnd) : addMonths(start, 12);
  const dates: Date[] = [];
  for (let i = 0; i < MAX_SENDS; i++) {
    const d = addMonths(start, i * step);
    if (d > end) break;
    dates.push(d);
  }
  return dates;
}

export interface NextOutreach {
  next?: Date;
  daysUntil: number | null;
  remaining: number;
  total: number;
}

/** The next send for a plan, and how many sends remain in the term. */
export function nextOutreach(
  plan: Pick<OutreachPlan, 'frequency' | 'startDate'>,
  contractEnd?: DateLike,
  now: DateLike = Date.now(),
): NextOutreach {
  const today = startOfDay(now);
  const all = outreachDates(plan, contractEnd);
  const remaining = all.filter((d) => d >= today);
  const next = remaining[0];
  return {
    ...(next ? { next } : {}),
    daysUntil: next ? Math.round((next.getTime() - today.getTime()) / DAY_MS) : null,
    remaining: remaining.length,
    total: all.length,
  };
}

/** "today" / "tomorrow" / "in 5 days". */
export const inDaysLabel = (days: number): string =>
  days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
