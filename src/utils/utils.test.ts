import { describe, expect, it } from 'vitest';
import { csvSafe, escapeHtml, printableDocument, tableHtml, toCsv } from './export';
import {
  dateTime,
  firstName,
  fromDateInput,
  greeting,
  initials,
  plural,
  shortDate,
  timeAgo,
  timeUntil,
  toDateInput,
} from './format';
import { sha256Hex } from './sha256';
import { cn } from './cn';

const NOW = new Date('2026-10-30T12:00:00');
const ago = (ms: number) => new Date(NOW.getTime() - ms);

describe('format', () => {
  it('describes how long ago something happened', () => {
    expect(timeAgo(ago(10_000), NOW)).toBe('just now');
    expect(timeAgo(ago(12 * 60_000), NOW)).toBe('12m ago');
    expect(timeAgo(ago(3 * 3_600_000), NOW)).toBe('3h ago');
    expect(timeAgo(ago(4 * 86_400_000), NOW)).toBe('4d ago');
    expect(timeAgo(ago(30 * 86_400_000), NOW)).toBe(shortDate(ago(30 * 86_400_000)));
  });

  it('describes time to a deadline', () => {
    expect(timeUntil(new Date(NOW.getTime() + 30_000), NOW)).toMatchObject({ label: 'in 1m', overdue: false });
    expect(timeUntil(new Date(NOW.getTime() + 4 * 3_600_000), NOW).label).toBe('in 4h');
    expect(timeUntil(new Date(NOW.getTime() - 2 * 86_400_000), NOW)).toMatchObject({
      label: '2d overdue',
      overdue: true,
      hours: -48,
    });
  });

  it('formats names and greetings', () => {
    expect(initials('Kate  Kortsch Smith')).toBe('KK');
    expect(initials('')).toBe('');
    expect(firstName('Kate Kortsch')).toBe('Kate');
    expect(greeting(new Date('2026-10-30T09:00:00'))).toBe('Good morning');
    expect(greeting(new Date('2026-10-30T15:00:00'))).toBe('Good afternoon');
    expect(greeting(new Date('2026-10-30T20:00:00'))).toBe('Good evening');
    expect(plural(1, 'case')).toBe('1 case');
    expect(plural(2, 'case')).toBe('2 cases');
    expect(dateTime(NOW)).toMatch(/Oct/);
  });

  it('round-trips date inputs in local time', () => {
    expect(toDateInput(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(toDateInput(undefined)).toBe('');
    expect(fromDateInput('2026-01-05')).toEqual(new Date(2026, 0, 5));
  });
});

describe('export', () => {
  it('escapes HTML', () => {
    expect(escapeHtml(`<img src=x onerror="a('b')">&`)).toBe(
      '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;',
    );
    expect(escapeHtml(null)).toBe('');
  });

  it('neutralises spreadsheet formulas and quotes cells', () => {
    expect(csvSafe('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvSafe('@cmd')).toBe("'@cmd");
    expect(csvSafe('plain')).toBe('plain');
    expect(
      toCsv([
        { a: 'x,y', b: 'say "hi"', c: null },
        { a: '-1', b: 2, c: true },
      ]),
    ).toBe('a,b,c\n"x,y","say ""hi""",\n\'-1,2,true');
    expect(toCsv([])).toBe('');
  });

  it('builds a printable report with escaped content', () => {
    const html = printableDocument('Cases <report>', tableHtml('Cases', ['Client'], [['<b>x</b>']]), NOW);
    expect(html).toContain('Cases &lt;report&gt;');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('Total: 1');
  });
});

describe('sha256', () => {
  it('matches the published test vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('a'.repeat(1000))).toBe('41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3');
  });
});

describe('cn', () => {
  it('merges Tailwind classes, later ones winning', () => {
    const hidden = false as boolean;
    expect(cn('px-2 text-sm', hidden && 'hidden', 'px-4')).toBe('text-sm px-4');
  });
});
