/**
 * Write hooks. Each mutation names the data it changes so the right queries
 * are refreshed afterwards; errors surface as a toast unless the caller
 * handles them itself (forms show them inline).
 */
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { toast } from 'sonner';
import type * as r from '@/data/schemas/requests';
import type { AlertStatus, CaseStatus, DocumentStatus, TaskStatus } from '@/types/domain';
import { errorMessage } from './client';
import {
  alertsApi,
  assistantApi,
  casesApi,
  clientsApi,
  documentsApi,
  tasksApi,
  templatesApi,
  workspaceApi,
} from './endpoints';
import { queryKeys } from './queryKeys';

function useApiMutation<TVars, TResult>(
  mutationFn: (vars: TVars) => Promise<TResult>,
  invalidates: readonly QueryKey[],
  opts: { errorToast?: boolean } = {},
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all(invalidates.map((queryKey) => qc.invalidateQueries({ queryKey })));
    },
    onError: (error) => {
      if (opts.errorToast !== false) toast.error(errorMessage(error));
    },
  });
}

const CASE_KEYS = [queryKeys.cases, queryKeys.auditLog, queryKeys.insights] as const;

// ---------- Cases ----------
export const useCreateCase = () =>
  useApiMutation((body: r.CreateCaseRequest) => casesApi.create(body), [...CASE_KEYS, queryKeys.documents], {
    errorToast: false,
  });
export const useSetCaseStatus = () =>
  useApiMutation(({ id, status }: { id: string; status: CaseStatus }) => casesApi.setStatus(id, status), CASE_KEYS);
export const useAddCaseNote = () =>
  useApiMutation(({ id, text }: { id: string; text: string }) => casesApi.addNote(id, text), [queryKeys.cases]);
export const useCompleteStep = () => useApiMutation((id: string) => casesApi.completeStep(id), CASE_KEYS);
export const useConvertCase = () =>
  useApiMutation(
    ({ id, ...body }: r.ConvertCaseRequest & { id: string }) => casesApi.convert(id, body),
    [...CASE_KEYS, queryKeys.documents],
    {
      errorToast: false,
    },
  );
export const useAddMeeting = () =>
  useApiMutation(
    ({ id, ...body }: r.MeetingRequest & { id: string }) => casesApi.addMeeting(id, body),
    [queryKeys.cases],
  );

// ---------- Alerts ----------
const ALERT_KEYS = [queryKeys.alerts, queryKeys.insights] as const;
export const useLinkAlert = () =>
  useApiMutation(({ id, clientId }: { id: string; clientId: string }) => alertsApi.link(id, clientId), ALERT_KEYS);
export const useSetAlertStatus = () =>
  useApiMutation(({ id, status }: { id: string; status: AlertStatus }) => alertsApi.setStatus(id, status), ALERT_KEYS);
export const useOpenCaseFromAlert = () =>
  useApiMutation((id: string) => alertsApi.openCase(id), [...ALERT_KEYS, ...CASE_KEYS]);
export const useEscalateAlert = () =>
  useApiMutation(
    ({ id, ...body }: r.ConvertCaseRequest & { id: string }) => alertsApi.escalate(id, body),
    [...ALERT_KEYS, ...CASE_KEYS, queryKeys.documents],
    { errorToast: false },
  );
export const useReplyToAlert = () =>
  useApiMutation(
    ({ id, ...body }: r.AlertReplyRequest & { id: string }) => alertsApi.reply(id, body),
    [...ALERT_KEYS, queryKeys.clients, queryKeys.cases, queryKeys.auditLog],
    { errorToast: false },
  );

// ---------- Tasks and documents ----------
export const useCreateTask = () =>
  useApiMutation((body: r.CreateTaskRequest) => tasksApi.create(body), [queryKeys.tasks, queryKeys.auditLog], {
    errorToast: false,
  });
export const useSetTaskStatus = () =>
  useApiMutation(
    ({ id, status }: { id: string; status: TaskStatus }) => tasksApi.setStatus(id, status),
    [queryKeys.tasks],
  );
export const useSetDocumentStatus = () =>
  useApiMutation(
    ({ id, status }: { id: string; status: DocumentStatus }) => documentsApi.setStatus(id, status),
    [queryKeys.documents],
  );

// ---------- Clients ----------
export const useIntake = () =>
  useApiMutation(
    (body: r.IntakeRequest) => clientsApi.intake(body),
    [queryKeys.clients, ...CASE_KEYS, queryKeys.documents],
    {
      errorToast: false,
    },
  );
export const useUpdateClient = () =>
  useApiMutation(
    ({ id, ...body }: r.UpdateClientRequest & { id: string }) => clientsApi.update(id, body),
    [queryKeys.clients],
  );
export const useAddTouchpoint = () =>
  useApiMutation(
    ({ id, ...body }: r.TouchpointRequest & { id: string }) => clientsApi.addTouchpoint(id, body),
    [queryKeys.clients],
  );
export const useAddCommunication = () =>
  useApiMutation(
    ({ id, ...body }: r.CommunicationRequest & { id: string }) => clientsApi.addCommunication(id, body),
    [queryKeys.clients, queryKeys.auditLog],
  );
export const useRevealClient = () => useApiMutation((id: string) => clientsApi.reveal(id), [queryKeys.auditLog]);

// ---------- Templates ----------
export const useSaveTemplate = () =>
  useApiMutation(
    ({ id, ...body }: r.TemplateRequest & { id?: string }) =>
      id ? templatesApi.update(id, body) : templatesApi.create(body),
    [queryKeys.templates, queryKeys.auditLog],
    { errorToast: false },
  );
export const useDeleteTemplate = () =>
  useApiMutation((id: string) => templatesApi.remove(id), [queryKeys.templates, queryKeys.auditLog]);

// ---------- Workspace ----------
export const useMarkNotificationRead = () =>
  useApiMutation((id: string) => workspaceApi.markNotificationRead(id), [queryKeys.notifications]);
export const useMarkAllNotificationsRead = () =>
  useApiMutation(() => workspaceApi.markAllNotificationsRead(), [queryKeys.notifications]);
export const useSyncConnector = () =>
  useApiMutation((id: string) => workspaceApi.syncConnector(id), [queryKeys.connectors]);
export const useCreateDraft = () =>
  useApiMutation((body: r.DraftRequest) => workspaceApi.createDraft(body), [queryKeys.drafts]);
export const useAskAssistant = () =>
  useApiMutation((body: r.AssistantRequest) => assistantApi.send(body), [queryKeys.auditLog], { errorToast: false });
