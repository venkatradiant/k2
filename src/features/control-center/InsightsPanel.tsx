import * as CollapsiblePrimitive from '@radix-ui/react-collapsible';
import { AlertTriangle, ChevronDown, Lightbulb, RefreshCw, Sparkles, TrendingUp, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ErrorState, ListSkeleton } from '@/components/common/States';
import { insightLink } from '@/domain/insights';
import { useInsights } from '@/services/api/queries';
import type { Insight } from '@/types/domain';
import { cn } from '@/utils/cn';

const typeMeta: Record<Insight['type'], { icon: typeof AlertTriangle; color: string; label: string }> = {
  risk: { icon: AlertTriangle, color: 'text-destructive bg-destructive/10', label: 'Risk' },
  action: { icon: TrendingUp, color: 'text-primary bg-primary/10', label: 'Action' },
  insight: { icon: Lightbulb, color: 'text-warning bg-warning/10', label: 'Pattern' },
};
const confidenceDots = { high: 3, medium: 2, low: 1 } as const;

function InsightRow({ insight, onDismiss }: { insight: Insight; onDismiss: () => void }) {
  const [open, setOpen] = useState(false);
  const meta = typeMeta[insight.type];
  const Icon = meta.icon;
  const link = insightLink(insight);
  return (
    <CollapsiblePrimitive.Root open={open} onOpenChange={setOpen} asChild>
      <li className="px-4 py-3">
        <div className="flex items-start gap-3">
          <span className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md', meta.color)}>
            <Icon className="size-3.5" aria-hidden />
            <span className="sr-only">{meta.label}:</span>
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              {link ? (
                <Link
                  to={link}
                  className="text-left text-sm font-medium leading-snug hover:underline focus-visible:underline focus-visible:outline-none"
                >
                  {insight.title}
                </Link>
              ) : (
                <p className="text-sm font-medium leading-snug">{insight.title}</p>
              )}
              <button
                type="button"
                onClick={onDismiss}
                className="-mr-1 rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Dismiss: ${insight.title}`}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{insight.description}</p>
            <div className="mt-2 flex items-center gap-3">
              <span className="flex items-center gap-0.5" title={`${insight.confidence} confidence`}>
                {[1, 2, 3].map((n) => (
                  <span
                    key={n}
                    aria-hidden
                    className={cn(
                      'h-1.5 w-3 rounded-full',
                      n <= confidenceDots[insight.confidence] ? 'bg-foreground/60' : 'bg-foreground/10',
                    )}
                  />
                ))}
                <span className="sr-only">{insight.confidence} confidence</span>
              </span>
              <CollapsiblePrimitive.Trigger className="flex min-h-6 items-center gap-0.5 rounded text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                Why?
                <ChevronDown className={cn('size-3 transition-transform', open && 'rotate-180')} aria-hidden />
              </CollapsiblePrimitive.Trigger>
            </div>
            <CollapsiblePrimitive.Content>
              <p className="mt-2 rounded-md bg-muted/60 p-2.5 text-xs leading-relaxed text-muted-foreground">
                {insight.reasoning}
              </p>
              {insight.suggestedAction && (
                <p className="mt-2 text-xs">
                  <span className="font-medium text-foreground">Suggested: </span>
                  <span className="text-muted-foreground">{insight.suggestedAction}</span>
                </p>
              )}
            </CollapsiblePrimitive.Content>
          </div>
        </div>
      </li>
    </CollapsiblePrimitive.Root>
  );
}

/** AI insights: suggestions only, each with its reasoning one click away. */
export function InsightsPanel() {
  const query = useInsights();
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set());
  const visible = (query.data ?? []).filter((i) => !dismissed.has(i.id));

  return (
    <section aria-labelledby="insights-heading" className="surface flex flex-col">
      <div className="flex h-12 items-center justify-between border-b border-border/70 px-4">
        <h2 id="insights-heading" className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-primary" aria-hidden />
          AI insights
        </h2>
        <button
          type="button"
          onClick={() => {
            setDismissed(new Set());
            void query.refetch();
          }}
          disabled={query.isFetching}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          aria-label={
            query.dataUpdatedAt
              ? `Refresh insights (updated ${new Date(query.dataUpdatedAt).toLocaleTimeString()})`
              : 'Refresh insights'
          }
        >
          <RefreshCw className={cn('size-3.5', query.isFetching && 'animate-spin')} aria-hidden />
        </button>
      </div>
      <div className="flex-1" aria-live="polite" aria-busy={query.isFetching}>
        {query.isPending ? (
          <ListSkeleton rows={3} label="Loading insights" />
        ) : query.isError ? (
          <ErrorState compact error={query.error} title="Couldn’t load insights" onRetry={() => void query.refetch()} />
        ) : visible.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">No insights right now.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {visible.map((i) => (
              <InsightRow
                key={i.id}
                insight={i}
                onDismiss={() => {
                  setDismissed((prev) => new Set(prev).add(i.id));
                }}
              />
            ))}
          </ul>
        )}
      </div>
      <p className="border-t border-border/70 px-4 py-2.5 text-2xs text-muted-foreground">
        Suggestions only — open “Why?” to see the reasoning.
      </p>
    </section>
  );
}
