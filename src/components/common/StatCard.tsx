import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/utils/cn';

type Tone = 'neutral' | 'primary' | 'warning' | 'danger' | 'success';

const toneStyles: Record<Tone, { icon: string; value: string }> = {
  neutral: { icon: 'bg-muted text-muted-foreground', value: 'text-foreground' },
  primary: { icon: 'bg-primary/10 text-primary', value: 'text-foreground' },
  warning: { icon: 'bg-warning/10 text-warning', value: 'text-foreground' },
  danger: { icon: 'bg-destructive/10 text-destructive', value: 'text-destructive' },
  success: { icon: 'bg-success/10 text-success', value: 'text-foreground' },
};

export interface StatCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: Tone;
  hint?: string;
  /** Makes the card a link to the matching filtered list. */
  to?: string;
  /** Colour the number only when it actually signals a problem. */
  emphasize?: boolean;
}

export function StatCard({ label, value, icon: Icon, tone = 'neutral', hint, to, emphasize }: StatCardProps) {
  const styles = toneStyles[tone];
  const content = (
    <>
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        <p
          className={cn(
            'tabular mt-1.5 text-[28px] font-semibold leading-none tracking-tight',
            emphasize ? styles.value : 'text-foreground',
          )}
        >
          {value}
        </p>
        {hint && <p className="mt-2 truncate text-xs text-muted-foreground">{hint}</p>}
      </div>
      <div className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', styles.icon)}>
        <Icon className="size-[18px]" aria-hidden />
      </div>
    </>
  );
  const className = 'flex w-full items-start justify-between gap-3 p-4 text-left';
  return to ? (
    <Link to={to} className={cn(className, 'surface-interactive focus-ring')}>
      {content}
    </Link>
  ) : (
    <div className={cn(className, 'surface')}>{content}</div>
  );
}
