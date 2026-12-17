import { ChevronRight, type LucideIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/utils/cn';

export interface PanelProps {
  title: string;
  icon: LucideIcon;
  /** Short qualifier shown after the title on wider screens. */
  hint?: string;
  /** "See all" style link in the header. */
  action?: { label: string; to: string };
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A titled card section. One component replaces the two copies in the prototype. */
export function Panel({ title, icon: Icon, hint, action, footer, children, className }: PanelProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn('surface flex min-w-0 flex-col', className)}>
      <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border/70 px-4 py-2">
        <h2 id={headingId} className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="size-4 text-muted-foreground" aria-hidden />
          {title}
          {hint && <span className="hidden font-normal text-muted-foreground sm:inline">· {hint}</span>}
        </h2>
        {action && (
          <Link
            to={action.to}
            className="flex min-h-6 items-center gap-0.5 rounded text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {action.label}
            <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      <div className="flex-1">{children}</div>
      {footer && <div className="border-t border-border/70 px-4 py-2.5 text-xs text-muted-foreground">{footer}</div>}
    </section>
  );
}
