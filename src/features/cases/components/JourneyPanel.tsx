// Stage tracker for the 5-step and 10-step journeys.
import { Check, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Pill, type Tone } from '@/components/ui/Pill';
import { annualReviewInfo, dueLabel, lastTouchpoint, nextCheckInDays, quarterlyGap } from '@/domain/engagement';
import { JOURNEY_LABEL, stepsFor } from '@/domain/journeys';
import type { Case, Client } from '@/types/domain';
import { cn } from '@/utils/cn';
import { shortDate } from '@/utils/format';

/** Under Ongoing Engagement sit the cadence touchpoint, the annual review and the annual meeting (Kate, 18 Sep). */
function OngoingEngagement({
  client,
  onOpenTouchpoints,
}: {
  client: Client;
  onOpenTouchpoints?: (() => void) | undefined;
}) {
  const next = nextCheckInDays(client);
  const review = annualReviewInfo(client);
  const meeting = lastTouchpoint(client, 'Annual meeting');
  const gap = quarterlyGap(client);
  const rows: [string, string, Tone][] = [
    [
      `${client.cadence} touchpoint`,
      dueLabel(next),
      next === null ? 'gray' : next < 0 ? 'red' : next <= 7 ? 'amber' : 'green',
    ],
    [
      'Annual touchpoint / review',
      dueLabel(review.daysUntil),
      review.daysUntil < 0 ? 'red' : review.daysUntil <= 30 ? 'amber' : 'green',
    ],
    [
      'Annual meeting (face-to-face or virtual)',
      meeting ? `Last held ${shortDate(meeting.date)} · ${meeting.mode}` : 'Not logged yet',
      meeting ? 'green' : 'gray',
    ],
  ];
  return (
    <div className="mt-5 rounded-lg border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5">
        <h3 className="eyebrow">Ongoing engagement · touchpoints</h3>
        {onOpenTouchpoints && (
          <Button size="sm" variant="outline" onClick={onOpenTouchpoints}>
            Log touchpoint
          </Button>
        )}
      </div>
      <ul className="divide-y divide-border/60">
        {rows.map(([label, value, tone]) => (
          <li key={label} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
            <span className="font-medium">{label}</span>
            <Pill tone={tone}>{value}</Pill>
          </li>
        ))}
      </ul>
      {gap && <p className="border-t border-border/70 px-4 py-2 text-xs font-medium text-destructive">{gap}</p>}
    </div>
  );
}

export interface JourneyPanelProps {
  caseItem: Case;
  client?: Client | undefined;
  onCompleteStep: () => void;
  completing?: boolean;
  onOpenTouchpoints?: () => void;
}

export function JourneyPanel({ caseItem, client, onCompleteStep, completing, onOpenTouchpoints }: JourneyPanelProps) {
  if (!caseItem.journey) return null;
  const steps = stepsFor(caseItem.journey);
  const current = caseItem.step ?? 1;
  const currentDef = steps.find((s) => s.n === current) ?? steps[0];
  const isLast = current >= steps.length;
  if (!currentDef) return null;

  return (
    <section className="surface p-5 sm:p-6" aria-labelledby="journey-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">
            {JOURNEY_LABEL[caseItem.journey]} · {steps.length}-step process
          </p>
          <h2 id="journey-heading" className="mt-1.5 text-base font-semibold">
            Step {current} of {steps.length}: {currentDef.name}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Stage owner: {currentDef.owner}</p>
        </div>
        {!isLast && caseItem.status !== 'Closed' && (
          <Button size="sm" onClick={onCompleteStep} loading={completing ?? false}>
            Complete step {current} {!completing && <ChevronRight aria-hidden />}
          </Button>
        )}
      </div>

      {/* A horizontal track on wide screens, a vertical list on phones so step names stay readable. */}
      <ol
        className="mt-5 grid gap-2 md:[grid-template-columns:repeat(var(--steps),minmax(0,1fr))]"
        style={{ ['--steps' as string]: steps.length }}
      >
        {steps.map((s) => {
          const done = s.n < current;
          const now = s.n === current;
          return (
            <li key={s.n} className="flex min-w-0 items-center gap-3 md:block" aria-current={now ? 'step' : undefined}>
              <div
                aria-hidden
                className={cn(
                  'hidden h-1.5 rounded-full md:block',
                  done ? 'bg-success' : now ? 'bg-primary' : 'bg-muted',
                )}
              />
              <div className="flex items-center gap-1.5 md:mt-2">
                <span
                  aria-hidden
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full text-2xs font-semibold',
                    done
                      ? 'bg-success/15 text-success'
                      : now
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground',
                  )}
                >
                  {done ? <Check className="size-3" /> : s.n}
                </span>
                <span
                  className={cn('text-xs md:truncate', now ? 'font-semibold' : 'text-muted-foreground')}
                  title={`Step ${s.n}: ${s.name} · ${s.owner}`}
                >
                  <span className="sr-only">
                    Step {s.n}
                    {done ? ', complete' : now ? ', current' : ''}:{' '}
                  </span>
                  {s.name}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {currentDef.name === 'Ongoing Engagement' && client && (
        <OngoingEngagement client={client} onOpenTouchpoints={onOpenTouchpoints} />
      )}

      {caseItem.convertedFrom && (
        <p className="mt-4 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          Converted from Pre-Victim Onboarding (was on Step {caseItem.convertedFrom.fromStep}). Source:{' '}
          {caseItem.convertedFrom.source}. Reason: {caseItem.convertedFrom.reason}. History is preserved in Activity.
        </p>
      )}
    </section>
  );
}
