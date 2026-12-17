import { DAY_MS, HOUR_MS, MINUTE_MS, type DateLike, ms, toDate } from '@/domain/time';

export const shortDate = (d: DateLike): string =>
  toDate(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export const dateTime = (d: DateLike): string =>
  toDate(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const longDate = (d: DateLike): string =>
  toDate(d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

export const dayMonth = (d: DateLike): string =>
  toDate(d).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

/** "just now", "12m ago", "3h ago", "4d ago", then a short date. */
export function timeAgo(input: DateLike, now: DateLike = Date.now()): string {
  const diff = ms(now) - ms(input);
  if (diff < MINUTE_MS) return 'just now';
  if (diff < HOUR_MS) return `${Math.floor(diff / MINUTE_MS)}m ago`;
  if (diff < DAY_MS) return `${Math.floor(diff / HOUR_MS)}h ago`;
  if (diff < 7 * DAY_MS) return `${Math.floor(diff / DAY_MS)}d ago`;
  return shortDate(input);
}

export interface TimeUntil {
  label: string;
  overdue: boolean;
  hours: number;
}

/** Signed distance to a moment: "in 4h", "2d overdue". */
export function timeUntil(input: DateLike, now: DateLike = Date.now()): TimeUntil {
  const diff = ms(input) - ms(now);
  const hours = diff / HOUR_MS;
  const abs = Math.abs(diff);
  const unit =
    abs < HOUR_MS
      ? `${Math.max(1, Math.round(abs / MINUTE_MS))}m`
      : abs < DAY_MS
        ? `${Math.round(abs / HOUR_MS)}h`
        : `${Math.round(abs / DAY_MS)}d`;
  return diff >= 0
    ? { label: `in ${unit}`, overdue: false, hours }
    : { label: `${unit} overdue`, overdue: true, hours };
}

export const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

export const firstName = (name: string): string => name.split(' ')[0] ?? name;

export function greeting(now: DateLike = Date.now()): string {
  const h = toDate(now).getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export const plural = (n: number, word: string, pluralWord = `${word}s`): string =>
  `${n} ${n === 1 ? word : pluralWord}`;

// Date boxes work in local time: going through UTC shifted the day by one in some time zones.
const pad = (n: number) => String(n).padStart(2, '0');

/** A Date as the YYYY-MM-DD value a date input expects, in local time. */
export function toDateInput(d?: DateLike): string {
  if (d === undefined) return '';
  const x = toDate(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

/** A date input value as a local Date at midnight. */
export function fromDateInput(v: string): Date {
  const [y = 1970, m = 1, day = 1] = v.split('-').map(Number);
  return new Date(y, m - 1, day);
}
