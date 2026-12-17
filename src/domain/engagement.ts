// Ongoing-engagement rules: check-in cadence, renewals, annual reviews and
// the quarterly-minimum touchpoint Kate asked for on 18 Sep.
import type { Client, ContactCadence, TouchpointType } from '@/types/domain';
import { DAY_MS, type DateLike, daysUntilCeil, ms } from './time';

export const CADENCE_DAYS: Record<ContactCadence, number> = {
  Weekly: 7,
  'Bi-weekly': 14,
  Monthly: 30,
  Quarterly: 90,
  Annual: 365,
};

export const DEFAULT_RENEWAL_NOTICE_DAYS = 90;
export const QUARTERLY_MINIMUM_DAYS = 90;

/** Days until the next cadence check-in is due (negative when late), or null when none is scheduled. */
export function nextCheckInDays(
  c: Pick<Client, 'lastContactDate' | 'cadence'>,
  now: DateLike = Date.now(),
): number | null {
  if (!c.lastContactDate) return null;
  return daysUntilCeil(ms(c.lastContactDate) + CADENCE_DAYS[c.cadence] * DAY_MS, now);
}

/** Same as nextCheckInDays, but only for active clients (the Clients page rule). */
export function activeCheckInDays(
  c: Pick<Client, 'lastContactDate' | 'cadence' | 'status'>,
  now: DateLike = Date.now(),
): number | null {
  return c.status === 'Active' ? nextCheckInDays(c, now) : null;
}

export interface RenewalInfo {
  daysLeft: number;
  windowOpen: boolean;
  windowOpens: Date;
}

/** Days until the contract end date, and whether the renewal window is open. */
export function renewalInfo(
  endDate: DateLike | undefined,
  noticeDays = DEFAULT_RENEWAL_NOTICE_DAYS,
  now: DateLike = Date.now(),
): RenewalInfo | null {
  if (endDate === undefined) return null;
  const end = ms(endDate);
  const daysLeft = daysUntilCeil(end, now);
  return { daysLeft, windowOpen: daysLeft <= noticeDays, windowOpens: new Date(end - noticeDays * DAY_MS) };
}

export const clientRenewal = (c: Pick<Client, 'contract'>, now: DateLike = Date.now()): RenewalInfo | null =>
  renewalInfo(c.contract?.endDate, c.contract?.renewalNoticeDays ?? DEFAULT_RENEWAL_NOTICE_DAYS, now);

export interface AnnualReviewInfo {
  due: Date;
  daysUntil: number;
  lastReview?: Date;
}

/** When the next annual review is due: one year after the last one, or after the engagement date. */
export function annualReviewInfo(
  c: Pick<Client, 'touchpoints' | 'contract' | 'createdAt'>,
  now: DateLike = Date.now(),
): AnnualReviewInfo {
  const last = lastTouchpoint(c, 'Annual review');
  const base = ms(last?.date ?? c.contract?.engagementDate ?? c.createdAt);
  const due = new Date(base + 365 * DAY_MS);
  return { due, daysUntil: daysUntilCeil(due, now), ...(last ? { lastReview: last.date } : {}) };
}

/** Kate asked for a touchpoint "at a minimum every quarter". Returns a warning when a client falls short. */
export function quarterlyGap(
  c: Pick<Client, 'cadence' | 'lastContactDate' | 'status'>,
  now: DateLike = Date.now(),
): string | null {
  if (c.status !== 'Active') return null;
  if (!c.lastContactDate) return 'No touchpoint logged yet';
  const days = Math.floor((ms(now) - ms(c.lastContactDate)) / DAY_MS);
  if (days > QUARTERLY_MINIMUM_DAYS) return `No contact for ${days} days (quarterly minimum)`;
  if (c.cadence === 'Annual') return 'Cadence is longer than the quarterly minimum';
  return null;
}

/** Most recent logged touchpoint of a given type. */
export function lastTouchpoint(c: Pick<Client, 'touchpoints'>, type: TouchpointType) {
  return (c.touchpoints ?? []).filter((t) => t.type === type).sort((a, b) => ms(b.date) - ms(a.date))[0];
}

/** "3 days overdue" / "Due today" / "Due in 4 days" / "Not scheduled". */
export function dueLabel(days: number | null): string {
  if (days === null) return 'Not scheduled';
  if (days < 0) return `${-days} days overdue`;
  if (days === 0) return 'Due today';
  return `Due in ${days} days`;
}

/** Compact check-in label used on cards: "2d late" / "Today" / "in 5d" / "—". */
export function checkInLabel(days: number | null): string {
  if (days === null) return '—';
  if (days < 0) return `${-days}d late`;
  if (days === 0) return 'Today';
  return `in ${days}d`;
}
