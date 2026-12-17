/**
 * Read hooks for server data. Every page reads through these, so caching,
 * request cancellation (TanStack Query passes an AbortSignal) and retries
 * are handled the same way everywhere.
 */
import { useQuery } from '@tanstack/react-query';
import {
  alertsApi,
  casesApi,
  clientsApi,
  documentsApi,
  tasksApi,
  templatesApi,
  usersApi,
  workspaceApi,
} from './endpoints';
import { queryKeys } from './queryKeys';

export const useUsers = () =>
  useQuery({ queryKey: queryKeys.users, queryFn: ({ signal }) => usersApi.list({ signal }), staleTime: Infinity });
export const useClients = () =>
  useQuery({ queryKey: queryKeys.clients, queryFn: ({ signal }) => clientsApi.list({ signal }) });
export const useCases = () =>
  useQuery({ queryKey: queryKeys.cases, queryFn: ({ signal }) => casesApi.list({ signal }) });
export const useAlerts = () =>
  useQuery({ queryKey: queryKeys.alerts, queryFn: ({ signal }) => alertsApi.list({ signal }) });
export const useTasks = () =>
  useQuery({ queryKey: queryKeys.tasks, queryFn: ({ signal }) => tasksApi.list({ signal }) });
export const useDocuments = () =>
  useQuery({ queryKey: queryKeys.documents, queryFn: ({ signal }) => documentsApi.list({ signal }) });
export const useTemplates = () =>
  useQuery({ queryKey: queryKeys.templates, queryFn: ({ signal }) => templatesApi.list({ signal }) });
export const useConnectors = () =>
  useQuery({ queryKey: queryKeys.connectors, queryFn: ({ signal }) => workspaceApi.connectors({ signal }) });
export const useAuditLog = () =>
  useQuery({ queryKey: queryKeys.auditLog, queryFn: ({ signal }) => workspaceApi.auditLog({ signal }) });
export const useOnboarding = () =>
  useQuery({ queryKey: queryKeys.onboarding, queryFn: ({ signal }) => workspaceApi.onboarding({ signal }) });
export const useNotifications = () =>
  useQuery({ queryKey: queryKeys.notifications, queryFn: ({ signal }) => workspaceApi.notifications({ signal }) });
export const useInsights = () =>
  useQuery({
    queryKey: queryKeys.insights,
    queryFn: ({ signal }) => workspaceApi.insights({ signal }),
    staleTime: Infinity,
  });

export function useCase(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.case(id ?? ''),
    queryFn: ({ signal }) => casesApi.get(id ?? '', { signal }),
    enabled: !!id,
    retry: (count, error) => !(error instanceof Error && 'status' in error && error.status === 404) && count < 1,
  });
}
