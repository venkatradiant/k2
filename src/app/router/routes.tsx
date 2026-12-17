import { Navigate, type RouteObject } from 'react-router';
import { AppLayout } from '@/app/layouts/AppLayout';
import { RequireAuth } from './RequireAuth';
import { NotFound, RouteError } from './RouteError';
import { PageSkeleton } from '@/components/ui/Skeleton';

const fallback = (
  <div className="p-6">
    <PageSkeleton />
  </div>
);

/** Route-level code splitting: each page's code loads on first visit. */
const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await load()).default,
});

export const routes: RouteObject[] = [
  {
    path: '/sign-in',
    lazy: page(() => import('@/features/auth/SignInPage')),
    errorElement: <RouteError />,
    hydrateFallbackElement: fallback,
  },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    hydrateFallbackElement: fallback,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            errorElement: <RouteError />,
            children: [
              { index: true, element: <Navigate to="/control-center" replace /> },
              { path: 'control-center', lazy: page(() => import('@/features/control-center/ControlCenterPage')) },
              { path: 'ai', lazy: page(() => import('@/features/assistant/AssistantPage')) },
              { path: 'alerts', lazy: page(() => import('@/features/alerts/AlertsPage')) },
              { path: 'cases', lazy: page(() => import('@/features/cases/CasesPage')) },
              { path: 'cases/:id', lazy: page(() => import('@/features/cases/CaseDetailPage')) },
              { path: 'clients', lazy: page(() => import('@/features/clients/ClientsPage')) },
              { path: 'onboarding', lazy: page(() => import('@/features/onboarding/OnboardingPage')) },
              { path: 'tasks', lazy: page(() => import('@/features/tasks/TasksPage')) },
              { path: 'analytics', lazy: page(() => import('@/features/analytics/AnalyticsPage')) },
              { path: 'connectors', lazy: page(() => import('@/features/connectors/ConnectorsPage')) },
              { path: 'templates', lazy: page(() => import('@/features/templates/TemplatesPage')) },
              { path: 'settings', lazy: page(() => import('@/features/settings/SettingsPage')) },
              { path: 'audit', lazy: page(() => import('@/features/audit/AuditLogPage')) },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFound /> },
];
