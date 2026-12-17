import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useMemo } from 'react';
import { NavLink } from 'react-router';
import kiiLogo from '@/assets/images/kii-logo.png';
import { Tooltip } from '@/components/ui/Menu';
import { useCurrentUser } from '@/features/auth/authContext';
import { useAlerts, useCases, useTasks } from '@/services/api/queries';
import { cn } from '@/utils/cn';
import { NAV_GROUPS, type CountKey } from './nav';

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img
        src={kiiLogo}
        alt=""
        className={cn('shrink-0 object-contain object-left', collapsed ? 'size-8' : 'h-9 w-auto')}
      />
      <span className={cn('text-[14px] font-semibold tracking-tight text-white', collapsed && 'sr-only')}>
        KII Consulting.Inc
      </span>
    </div>
  );
}

function useNavCounts(): Record<CountKey, number> {
  const user = useCurrentUser();
  const alerts = useAlerts();
  const cases = useCases();
  const tasks = useTasks();
  return useMemo(
    () => ({
      newAlerts: alerts.data?.filter((a) => a.status === 'New').length ?? 0,
      openCases: cases.data?.filter((c) => c.status !== 'Closed').length ?? 0,
      myOpenTasks: tasks.data?.filter((t) => t.owner === user.name && t.status !== 'Done').length ?? 0,
    }),
    [alerts.data, cases.data, tasks.data, user.name],
  );
}

const countLabel: Record<CountKey, string> = { newAlerts: 'new', openCases: 'open', myOpenTasks: 'open for you' };

export function SidebarNav({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const counts = useNavCounts();
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p
            className={cn(
              'mb-1.5 px-2.5 text-2xs font-semibold uppercase tracking-[0.1em] text-sidebar-foreground',
              collapsed && 'sr-only',
            )}
          >
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const count = item.count ? counts[item.count] : 0;
              const accessibleName = `${item.label}${item.count && count > 0 ? `, ${count} ${countLabel[item.count]}` : ''}`;
              const link = (
                <NavLink
                  to={item.path}
                  onClick={onNavigate}
                  aria-label={collapsed ? accessibleName : undefined}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                      isActive
                        ? 'bg-sidebar-accent text-white'
                        : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-white',
                      collapsed && 'justify-center px-0',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden
                          className="absolute left-0 top-1.5 h-6 w-[3px] rounded-r bg-sidebar-primary"
                        />
                      )}
                      <Icon
                        className={cn('size-[18px] shrink-0', isActive ? 'text-sidebar-primary' : 'opacity-80')}
                        aria-hidden
                      />
                      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                      {!collapsed && count > 0 && (
                        <span
                          className={cn(
                            'tabular min-w-[22px] rounded-full px-1.5 py-px text-center text-2xs font-semibold',
                            item.count === 'newAlerts'
                              ? 'bg-sidebar-primary text-[hsl(210_4%_11%)]'
                              : 'bg-white/10 text-white/85',
                          )}
                        >
                          {count}
                          <span className="sr-only"> {item.count ? countLabel[item.count] : ''}</span>
                        </span>
                      )}
                      {collapsed && count > 0 && item.count === 'newAlerts' && (
                        <span aria-hidden className="absolute right-2 top-1.5 size-2 rounded-full bg-sidebar-primary" />
                      )}
                    </>
                  )}
                </NavLink>
              );
              return (
                <li key={item.path}>
                  {collapsed ? (
                    <Tooltip side="right" content={`${item.label}${count > 0 ? ` · ${count}` : ''}`}>
                      {link}
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <aside
      aria-label="Sidebar"
      className={cn(
        'hidden h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:flex',
        collapsed ? 'w-[68px]' : 'w-[248px]',
      )}
    >
      <div className={cn('flex h-16 items-center px-4', collapsed && 'justify-center px-0')}>
        <Logo collapsed={collapsed} />
      </div>
      <SidebarNav collapsed={collapsed} />
      <div className={cn('flex items-center border-t border-sidebar-border p-3', collapsed && 'justify-center')}>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          {...(collapsed ? { 'aria-label': 'Expand sidebar' } : {})}
          className="flex h-8 items-center gap-2 rounded-md px-2.5 text-xs font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4" aria-hidden />
          ) : (
            <PanelLeftClose className="size-4" aria-hidden />
          )}
          {!collapsed && <span>Collapse sidebar</span>}
        </button>
        {!collapsed && <span className="ml-auto text-2xs text-sidebar-foreground">Internal use only</span>}
      </div>
    </aside>
  );
}
