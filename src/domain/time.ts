export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export type DateLike = Date | string | number;

export const toDate = (d: DateLike): Date => (d instanceof Date ? d : new Date(d));
export const ms = (d: DateLike): number => toDate(d).getTime();

/** Whole days from `now` until `date`, rounded up (negative when in the past). */
export const daysUntilCeil = (date: DateLike, now: DateLike = Date.now()): number =>
  Math.ceil((ms(date) - ms(now)) / DAY_MS);

/** Midnight at the start of the given day, local time. */
export function startOfDay(d: DateLike = Date.now()): Date {
  const x = new Date(ms(d));
  x.setHours(0, 0, 0, 0);
  return x;
}

export const addMonths = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());

export const isSameDay = (a: DateLike, b: DateLike): boolean => toDate(a).toDateString() === toDate(b).toDateString();
