import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  CheckSquare,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Plug,
  ScrollText,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type CountKey = 'newAlerts' | 'openCases' | 'myOpenTasks';

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  count?: CountKey;
}

export const NAV_GROUPS: readonly { label: string; items: readonly NavItem[] }[] = [
  {
    label: 'Workspace',
    items: [
      { path: '/control-center', label: 'Control Center', icon: LayoutDashboard },
      { path: '/ai', label: 'Ask Atlas', icon: MessageSquare },
    ],
  },
  {
    label: 'Operations',
    items: [
      { path: '/alerts', label: 'Alerts', icon: AlertTriangle, count: 'newAlerts' },
      { path: '/cases', label: 'Cases', icon: Briefcase, count: 'openCases' },
      { path: '/tasks', label: 'Tasks', icon: CheckSquare, count: 'myOpenTasks' },
      { path: '/clients', label: 'Clients', icon: Users },
      { path: '/onboarding', label: 'Onboarding', icon: ClipboardList },
    ],
  },
  {
    label: 'Insights',
    items: [
      { path: '/analytics', label: 'Analytics', icon: BarChart3 },
      { path: '/audit', label: 'Audit Log', icon: ScrollText },
    ],
  },
  {
    label: 'Configure',
    items: [
      { path: '/connectors', label: 'Connectors', icon: Plug },
      { path: '/templates', label: 'Templates', icon: FileText },
      { path: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const ALL_NAV_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
