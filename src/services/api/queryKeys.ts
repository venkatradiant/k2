/** Query keys in one place, so invalidation after a mutation is never guessed. */
export const queryKeys = {
  session: ['session'] as const,
  users: ['users'] as const,
  clients: ['clients'] as const,
  cases: ['cases'] as const,
  case: (id: string) => ['cases', id] as const,
  alerts: ['alerts'] as const,
  tasks: ['tasks'] as const,
  documents: ['documents'] as const,
  templates: ['templates'] as const,
  connectors: ['connectors'] as const,
  auditLog: ['audit-log'] as const,
  onboarding: ['onboarding'] as const,
  notifications: ['notifications'] as const,
  drafts: ['drafts'] as const,
  insights: ['insights'] as const,
};

export type QueryKey = (typeof queryKeys)[keyof typeof queryKeys];
