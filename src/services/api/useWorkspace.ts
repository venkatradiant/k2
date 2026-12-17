import type { UseQueryResult } from '@tanstack/react-query';
import { useAlerts, useCases, useClients, useDocuments, useTasks } from './queries';

type DataOf<Q> = Q extends UseQueryResult<infer D> ? D : never;

/**
 * Combine several queries into one loading/error/data state for pages that
 * need them together (Control Center, Analytics).
 */
export function combineQueries<const Qs extends Record<string, UseQueryResult>>(queries: Qs) {
  const list = Object.values(queries);
  const failed = list.find((q) => q.isError);
  const ready = list.every((q) => q.data !== undefined);
  const data = ready
    ? (Object.fromEntries(Object.entries(queries).map(([k, q]) => [k, q.data])) as { [K in keyof Qs]: DataOf<Qs[K]> })
    : undefined;
  return {
    data,
    isPending: !ready && !failed,
    isError: !!failed,
    error: failed?.error,
    refetch: () => Promise.all(list.filter((q) => q.isError || q.data === undefined).map((q) => q.refetch())),
  };
}

export function useWorkspace() {
  return combineQueries({
    cases: useCases(),
    alerts: useAlerts(),
    tasks: useTasks(),
    clients: useClients(),
    documents: useDocuments(),
  });
}
