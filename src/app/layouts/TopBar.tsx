import { Bell, CheckCheck, LogOut, Menu, Moon, Plus, Search, Settings, Sun } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useTheme } from '@/app/providers/themeContext';
import { Button } from '@/components/ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/Menu';
import { useAuth, useCurrentUser } from '@/features/auth/authContext';
import { useMarkAllNotificationsRead, useMarkNotificationRead } from '@/services/api/mutations';
import { useNotifications } from '@/services/api/queries';
import { cn } from '@/utils/cn';
import { initials, timeAgo } from '@/utils/format';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

function Notifications() {
  const navigate = useNavigate();
  const { data: notifications = [] } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        >
          <Bell className="!size-[18px]" aria-hidden />
          {unread > 0 && (
            <span
              aria-hidden
              className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-2xs font-semibold text-destructive-foreground ring-2 ring-card"
            >
              {unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(360px,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Notifications</h2>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => {
                markAll.mutate();
              }}
              className="flex min-h-6 items-center gap-1 rounded text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <CheckCheck className="size-3.5" aria-hidden /> Mark all read
            </button>
          )}
        </div>
        <ul className="max-h-96 overflow-y-auto">
          {notifications.length === 0 ? (
            <li className="p-6 text-center text-sm text-muted-foreground">You're all caught up.</li>
          ) : (
            notifications.map((n) => (
              <li key={n.id} className="border-b border-border/60 last:border-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!n.read) markRead.mutate(n.id);
                    if (n.link) void navigate(n.link);
                  }}
                  className="flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none"
                >
                  <span
                    aria-hidden
                    className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-primary')}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn('block text-sm', n.read ? 'text-muted-foreground' : 'font-medium text-foreground')}
                    >
                      {!n.read && <span className="sr-only">Unread: </span>}
                      {n.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{n.description}</span>
                    <span className="mt-1 block text-2xs text-muted-foreground">{timeAgo(n.timestamp)}</span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function TopBar({ onOpenSearch, onOpenMobileNav }: { onOpenSearch: () => void; onOpenMobileNav: () => void }) {
  const navigate = useNavigate();
  const { resolvedTheme, setTheme } = useTheme();
  const { signOut } = useAuth();
  const user = useCurrentUser();
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b bg-card px-4 shadow-topbar sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMobileNav} aria-label="Open navigation">
        <Menu className="!size-5" aria-hidden />
      </Button>

      <button
        type="button"
        onClick={onOpenSearch}
        aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        className="focus-ring flex h-9 w-full max-w-md items-center gap-2.5 rounded-lg border border-input bg-background px-3 text-sm text-muted-foreground transition-colors hover:border-foreground/30"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate text-left">Search or jump to…</span>
        <kbd className="hidden h-5 items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-2xs font-medium sm:inline-flex">
          {isMac ? '⌘' : 'Ctrl'} K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button aria-label="Create">
              <Plus aria-hidden />
              <span className="hidden sm:inline">Create</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={() => void navigate('/cases?new=1')}>New case</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void navigate('/tasks?new=1')}>New task</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void navigate('/clients?new=1')}>New client</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Notifications />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="focus-ring flex size-9 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
            >
              <span aria-hidden>{initials(user.name)}</span>
              <span className="sr-only">Account menu for {user.name}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="text-xs text-muted-foreground">{user.role}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                setTheme(nextTheme);
              }}
            >
              {nextTheme === 'light' ? <Sun aria-hidden /> : <Moon aria-hidden />}
              {nextTheme === 'light' ? 'Light theme' : 'Dark theme'}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void navigate('/settings')}>
              <Settings aria-hidden /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                void signOut().then(() => navigate('/sign-in', { replace: true }));
              }}
            >
              <LogOut aria-hidden /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
