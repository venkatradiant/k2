import { describe, expect, it } from 'vitest';
import { makeClient } from '@/test/factories';
import { inDaysLabel, nextOccurrence, nextOutreach, outreachDates, upcomingDates } from './clientDates';

const NOW = new Date(2026, 9, 30, 12); // 30 Oct 2026, local time

describe('yearly dates', () => {
  it('finds the next birthday this year, today, or next year', () => {
    expect(nextOccurrence(new Date(1970, 10, 5), NOW)).toEqual({
      next: new Date(2026, 10, 5),
      daysUntil: 6,
      years: 56,
    });
    expect(nextOccurrence(new Date(1980, 9, 30), NOW).daysUntil).toBe(0);
    const passed = nextOccurrence(new Date(1990, 0, 15), NOW);
    expect(passed.next).toEqual(new Date(2027, 0, 15));
    expect(passed.years).toBe(37);
  });

  it('lists birthdays and important dates inside the window, nearest first, skipping dormant clients', () => {
    const clients = [
      makeClient({ id: 'a', name: 'A', dateOfBirth: new Date(1960, 10, 10) }),
      makeClient({
        id: 'b',
        name: 'B',
        importantDates: [{ id: 'd1', label: 'Wedding anniversary', date: new Date(1995, 10, 2) }],
      }),
      makeClient({ id: 'c', name: 'C', status: 'Dormant', dateOfBirth: new Date(1960, 10, 1) }),
      makeClient({ id: 'd', name: 'D', dateOfBirth: new Date(1960, 11, 25) }),
    ];
    const upcoming = upcomingDates(clients, 14, NOW);
    expect(upcoming.map((u) => [u.client.id, u.label, u.daysUntil])).toEqual([
      ['b', 'Wedding anniversary', 3],
      ['a', 'Birthday', 11],
    ]);
    expect(upcoming[1]?.key).toBe('dob-a');
  });

  it('labels days', () => {
    expect(inDaysLabel(0)).toBe('today');
    expect(inDaysLabel(1)).toBe('tomorrow');
    expect(inDaysLabel(9)).toBe('in 9 days');
  });
});

describe('outreach during the term', () => {
  it('schedules monthly and quarterly sends until the contract ends', () => {
    const start = new Date(2026, 0, 15);
    expect(outreachDates({ frequency: 'Monthly', startDate: start }, new Date(2026, 3, 15))).toHaveLength(4);
    expect(
      outreachDates({ frequency: 'Quarterly', startDate: start }, new Date(2026, 11, 31)).map((d) => d.getMonth()),
    ).toEqual([0, 3, 6, 9]);
    // Without an end date, one year of sends.
    expect(outreachDates({ frequency: 'Monthly', startDate: start })).toHaveLength(13);
  });

  it('finds the next send and counts what is left', () => {
    const plan = { frequency: 'Monthly' as const, startDate: new Date(2026, 5, 2) };
    expect(nextOutreach(plan, new Date(2027, 5, 2), NOW)).toEqual({
      next: new Date(2026, 10, 2),
      daysUntil: 3,
      remaining: 8,
      total: 13,
    });
    expect(nextOutreach(plan, new Date(2026, 8, 1), NOW)).toEqual({ daysUntil: null, remaining: 0, total: 3 });
  });
});
