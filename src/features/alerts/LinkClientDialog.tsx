import { ArrowRight, Search } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { useLinkAlert } from '@/services/api/mutations';
import { useClients } from '@/services/api/queries';
import type { Alert } from '@/types/domain';

/** Match an unlinked alert to a client (dormant clients are not offered). */
export function LinkClientDialog({
  alert,
  onOpenChange,
}: {
  alert: Alert | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: clients = [] } = useClients();
  const link = useLinkAlert();
  const [query, setQuery] = useState('');
  const matches = clients.filter(
    (c) => c.status !== 'Dormant' && c.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const close = (open: boolean) => {
    if (!open) setQuery('');
    onOpenChange(open);
  };

  return (
    <Dialog open={!!alert} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Link to client</DialogTitle>
          <DialogDescription className="line-clamp-2">{alert?.title}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            autoFocus
            aria-label="Find a client"
            placeholder="Find a client…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <ul className="-mx-1 max-h-72 space-y-1 overflow-y-auto px-1" aria-label="Matching clients">
          {matches.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                disabled={link.isPending}
                onClick={() => {
                  if (!alert) return;
                  link.mutate(
                    { id: alert.id, clientId: c.id },
                    {
                      onSuccess: () => {
                        toast.success(`Linked to ${c.name}`, {
                          description: 'Next step: open a case if action is needed.',
                        });
                        close(false);
                      },
                    },
                  );
                }}
                className="flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                <span>
                  <span className="block text-sm font-medium">{c.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {c.tier} · {c.sensitivityLevel} sensitivity
                  </span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
          {matches.length === 0 && (
            <li className="py-6 text-center text-sm text-muted-foreground">No clients match.</li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
