import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

/**
 * One visual language for every status: a soft tinted pill with an optional
 * coloured dot. Saturated fills are reserved for things that are on fire.
 */
export type Tone = 'red' | 'amber' | 'green' | 'blue' | 'violet' | 'gray';

const toneClass: Record<Tone, string> = {
  red: 'bg-destructive/10 text-destructive ring-destructive/20',
  amber: 'bg-warning/10 text-warning ring-warning/25',
  green: 'bg-success/10 text-success ring-success/20',
  blue: 'bg-info/10 text-info ring-info/20',
  violet: 'bg-monitoring/10 text-monitoring ring-monitoring/20',
  gray: 'bg-muted text-muted-foreground ring-border',
};

const dotClass: Record<Tone, string> = {
  red: 'bg-destructive',
  amber: 'bg-warning',
  green: 'bg-success',
  blue: 'bg-info',
  violet: 'bg-monitoring',
  gray: 'bg-muted-foreground/60',
};

export function Pill({
  tone,
  children,
  dot = true,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium ring-1 ring-inset',
        toneClass[tone],
        className,
      )}
    >
      {dot && <span aria-hidden className={cn('size-1.5 rounded-full', dotClass[tone])} />}
      {children}
    </span>
  );
}

/** Small uppercase tag used inside tables, e.g. "NEW" or "NOT TRIAGED". */
export function Tag({ tone, children }: { tone: 'red' | 'primary'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'whitespace-nowrap rounded px-1.5 py-0.5 text-2xs font-semibold uppercase',
        tone === 'red' ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
      )}
    >
      {children}
    </span>
  );
}
