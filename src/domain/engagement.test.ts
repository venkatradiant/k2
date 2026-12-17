import { describe, expect, it } from 'vitest';
import { NOW, daysFromNow, makeClient } from '@/test/factories';
import {
  activeCheckInDays,
  annualReviewInfo,
  checkInLabel,
  clientRenewal,
  dueLabel,
  lastTouchpoint,
  nextCheckInDays,
  quarterlyGap,
  renewalInfo,
} from './engagement';

describe('check-in cadence', () => {
  it('counts days to the next cadence touchpoint', () => {
    expect(nextCheckInDays(makeClient({ cadence: 'Weekly', lastContactDate: daysFromNow(-3) }), NOW)).toBe(4);
    expect(nextCheckInDays(makeClient({ cadence: 'Monthly', lastContactDate: daysFromNow(-40) }), NOW)).toBe(-10);
    expect(nextCheckInDays(makeClient({ lastContactDate: undefined }), NOW)).toBeNull();
  });

  it('only schedules active clients on the Clients page', () => {
    expect(activeCheckInDays(makeClient({ status: 'Dormant', lastContactDate: daysFromNow(-1) }), NOW)).toBeNull();
    expect(activeCheckInDays(makeClient({ cadence: 'Bi-weekly', lastContactDate: daysFromNow(-1) }), NOW)).toBe(13);
  });

  it('labels due dates', () => {
    expect(dueLabel(null)).toBe('Not scheduled');
    expect(dueLabel(-3)).toBe('3 days overdue');
    expect(dueLabel(0)).toBe('Due today');
    expect(dueLabel(5)).toBe('Due in 5 days');
    expect(checkInLabel(null)).toBe('—');
    expect(checkInLabel(-2)).toBe('2d late');
    expect(checkInLabel(0)).toBe('Today');
    expect(checkInLabel(4)).toBe('in 4d');
  });
});

describe('renewals', () => {
  it('opens the window at the notice period', () => {
    expect(renewalInfo(daysFromNow(91), 90, NOW)).toMatchObject({ daysLeft: 91, windowOpen: false });
    expect(renewalInfo(daysFromNow(90), 90, NOW)).toMatchObject({ daysLeft: 90, windowOpen: true });
    expect(renewalInfo(daysFromNow(-4), 90, NOW)?.daysLeft).toBe(-4);
    expect(renewalInfo(daysFromNow(100), 90, NOW)?.windowOpens.getTime()).toBe(daysFromNow(10).getTime());
    expect(renewalInfo(undefined)).toBeNull();
  });

  it('reads the client contract with a 90-day default', () => {
    expect(
      clientRenewal(
        makeClient({ contract: { endDate: daysFromNow(30), renewalNoticeDays: 14, billing: 'Annual' } }),
        NOW,
      )?.windowOpen,
    ).toBe(false);
    expect(clientRenewal(makeClient(), NOW)).toBeNull();
  });
});

describe('annual review', () => {
  it('is due a year after the last review, else after engagement, else after creation', () => {
    const reviewed = makeClient({
      touchpoints: [{ id: 't', date: daysFromNow(-300), type: 'Annual review', mode: 'In-person' }],
    });
    expect(annualReviewInfo(reviewed, NOW).daysUntil).toBe(65);
    expect(annualReviewInfo(reviewed, NOW).lastReview).toEqual(daysFromNow(-300));
    const engaged = makeClient({
      contract: { engagementDate: daysFromNow(-370), renewalNoticeDays: 90, billing: 'Annual' },
    });
    expect(annualReviewInfo(engaged, NOW).daysUntil).toBe(-5);
    expect(annualReviewInfo(makeClient({ createdAt: daysFromNow(-10) }), NOW).daysUntil).toBe(355);
  });

  it('uses the most recent touchpoint of a type', () => {
    const c = makeClient({
      touchpoints: [
        { id: 'a', date: daysFromNow(-50), type: 'Annual meeting', mode: 'Remote' },
        { id: 'b', date: daysFromNow(-5), type: 'Annual meeting', mode: 'In-person' },
        { id: 'c', date: daysFromNow(-1), type: 'Quarterly touchpoint', mode: 'Remote' },
      ],
    });
    expect(lastTouchpoint(c, 'Annual meeting')?.id).toBe('b');
    expect(lastTouchpoint(makeClient(), 'Annual meeting')).toBeUndefined();
  });
});

describe('quarterly minimum', () => {
  it('warns about active clients silent for over 90 days or on an annual cadence', () => {
    expect(quarterlyGap(makeClient({ lastContactDate: daysFromNow(-97) }), NOW)).toBe(
      'No contact for 97 days (quarterly minimum)',
    );
    expect(quarterlyGap(makeClient({ lastContactDate: daysFromNow(-90) }), NOW)).toBeNull();
    expect(quarterlyGap(makeClient({ lastContactDate: undefined }), NOW)).toBe('No touchpoint logged yet');
    expect(quarterlyGap(makeClient({ cadence: 'Annual', lastContactDate: daysFromNow(-1) }), NOW)).toBe(
      'Cadence is longer than the quarterly minimum',
    );
    expect(quarterlyGap(makeClient({ status: 'Onboarding' }), NOW)).toBeNull();
  });
});
