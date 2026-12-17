import { Command } from 'cmdk';
import { AlertTriangle, Briefcase, CheckSquare, Moon, Plus, Search, Sun, User } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useTheme } from '@/app/providers/themeContext';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/Dialog';
import { useAlerts, useCases, useClients, useTasks } from '@/services/api/queries';
import { ALL_NAV_ITEMS } from './nav';

const RESULT_LIMIT = 30;

function Item({
  value,
  onSelect,
  icon,
  children,
  meta,
}: {
  value: string;
  onSelect: () => void;
  icon: ReactNode;
  children: ReactNode;
  meta?: string;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex min-h-9 cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {meta && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{meta}</span>}
    </Command.Item>
  );
}

const groupClass =
  'px-1 py-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground';

/** ⌘K / Ctrl+K: jump to any page, record or action. */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const { resolvedTheme, setTheme } = useTheme();
  const { data: cases = [] } = useCases();
  const { data: clients = [] } = useClients();
  const { data: alerts = [] } = useAlerts();
  const { data: tasks = [] } = useTasks();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onOpenChange]);

  const go = (path: string) => {
    onOpenChange(false);
    void navigate(path);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideClose className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Search and jump to</DialogTitle>
        <DialogDescription className="sr-only">
          Type to search pages, cases, clients, alerts and tasks. Use the arrow keys to choose.
        </DialogDescription>
        <Command label="Search and jump to" loop>
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <Command.Input
              autoFocus
              placeholder="Search cases, clients, alerts, tasks, or jump to a page…"
              className="flex h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Command.List className="max-h-[min(420px,60dvh)] overflow-y-auto p-1">
            <Command.Empty className="py-6 text-center text-sm text-muted-foreground">No matches.</Command.Empty>
            <Command.Group heading="Quick actions" className={groupClass}>
              <Item
                value="new case"
                icon={<Plus />}
                onSelect={() => {
                  go('/cases?new=1');
                }}
              >
                New case
              </Item>
              <Item
                value="new task"
                icon={<Plus />}
                onSelect={() => {
                  go('/tasks?new=1');
                }}
              >
                New task
              </Item>
              <Item
                value="new client"
                icon={<Plus />}
                onSelect={() => {
                  go('/clients?new=1');
                }}
              >
                New client
              </Item>
              <Item
                value="switch theme dark light"
                icon={resolvedTheme === 'dark' ? <Sun /> : <Moon />}
                onSelect={() => {
                  setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
                  onOpenChange(false);
                }}
              >
                Switch to {resolvedTheme === 'dark' ? 'light' : 'dark'} theme
              </Item>
            </Command.Group>
            <Command.Separator className="-mx-1 h-px bg-border" />
            <Command.Group heading="Pages" className={groupClass}>
              {ALL_NAV_ITEMS.map((item) => (
                <Item
                  key={item.path}
                  value={`page ${item.label}`}
                  icon={<item.icon />}
                  onSelect={() => {
                    go(item.path);
                  }}
                >
                  {item.label}
                </Item>
              ))}
            </Command.Group>
            {cases.length > 0 && (
              <Command.Group heading="Cases" className={groupClass}>
                {cases.slice(0, RESULT_LIMIT).map((c) => (
                  <Item
                    key={c.id}
                    value={`case ${c.id} ${c.clientName} ${c.incidentType} ${c.owner}`}
                    icon={<Briefcase />}
                    meta={c.status}
                    onSelect={() => {
                      go(`/cases/${c.id}`);
                    }}
                  >
                    {c.clientName} — {c.incidentType}
                  </Item>
                ))}
              </Command.Group>
            )}
            {clients.length > 0 && (
              <Command.Group heading="Clients" className={groupClass}>
                {clients.slice(0, RESULT_LIMIT).map((c) => (
                  <Item
                    key={c.id}
                    value={`client ${c.id} ${c.name} ${c.tier}`}
                    icon={<User />}
                    meta={c.tier}
                    onSelect={() => {
                      go(`/clients?focus=${c.id}`);
                    }}
                  >
                    {c.name}
                  </Item>
                ))}
              </Command.Group>
            )}
            {alerts.length > 0 && (
              <Command.Group heading="Alerts" className={groupClass}>
                {alerts.slice(0, RESULT_LIMIT).map((a) => (
                  <Item
                    key={a.id}
                    value={`alert ${a.id} ${a.title} ${a.clientName ?? ''}`}
                    icon={<AlertTriangle />}
                    meta={a.status}
                    onSelect={() => {
                      go(`/alerts?open=${a.id}`);
                    }}
                  >
                    {a.title}
                  </Item>
                ))}
              </Command.Group>
            )}
            {tasks.length > 0 && (
              <Command.Group heading="Tasks" className={groupClass}>
                {tasks.slice(0, RESULT_LIMIT).map((t) => (
                  <Item
                    key={t.id}
                    value={`task ${t.id} ${t.title} ${t.owner}`}
                    icon={<CheckSquare />}
                    meta={t.status}
                    // A task on a case opens the case; others open the task list.
                    onSelect={() => {
                      go(t.caseId ? `/cases/${t.caseId}` : '/tasks?view=all');
                    }}
                  >
                    {t.title}
                  </Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
