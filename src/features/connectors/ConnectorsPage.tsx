import { Inbox, KeyRound, Play, Plug, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { Button } from '@/components/ui/Button';
import { Pill, type Tone } from '@/components/ui/Pill';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useSyncConnector } from '@/services/api/mutations';
import { useConnectors } from '@/services/api/queries';
import type { Connector } from '@/types/domain';
import { timeAgo } from '@/utils/format';

const typeIcon: Record<Connector['type'], typeof Plug> = {
  'Vendor Import': Upload,
  'Email Inbox': Inbox,
  API: KeyRound,
  Manual: Plug,
};
const statusTone: Record<Connector['status'], Tone> = { Active: 'green', Inactive: 'gray', Error: 'red' };

export default function ConnectorsPage() {
  const connectors = useConnectors();
  const sync = useSyncConnector();
  const list = connectors.data ?? [];
  const active = list.filter((c) => c.status === 'Active').length;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Connectors"
        description={`Equifax is the single monitoring source for now.${connectors.data ? ` ${active} of ${list.length} sources active.` : ''} Alerts from these land in the Alerts inbox.`}
      />
      <QueryState query={connectors} loading={<PageSkeleton label="Loading connectors" />}>
        {(items) =>
          items.length === 0 ? (
            <div className="surface">
              <EmptyState icon={Plug} title="No connectors set up" />
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((c) => {
                const Icon = typeIcon[c.type];
                return (
                  <li key={c.id} className="surface flex flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <span
                        aria-hidden
                        className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground"
                      >
                        <Icon className="size-5" />
                      </span>
                      <Pill tone={statusTone[c.status]}>{c.status}</Pill>
                    </div>
                    <h2 className="mt-4 font-semibold">{c.name}</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">{c.type}</p>
                    <p className="mt-3 text-sm text-muted-foreground">{c.description}</p>
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-border/70 pt-4 text-xs text-muted-foreground">
                      <span>{c.lastSync ? `Synced ${timeAgo(c.lastSync)}` : 'Never synced'}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Simulate ${c.name} sync`}
                        loading={sync.isPending && sync.variables === c.id}
                        onClick={() => {
                          sync.mutate(c.id, {
                            onSuccess: () =>
                              toast.success(`Simulated ${c.name} sync`, { description: 'No real data was imported.' }),
                          });
                        }}
                      >
                        {!(sync.isPending && sync.variables === c.id) && <Play aria-hidden />} Simulate
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </QueryState>
    </div>
  );
}
