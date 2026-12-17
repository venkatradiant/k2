import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { SimpleSelect } from '@/components/ui/Select';
import { TASK_PRIORITIES } from '@/data/schemas/entities';
import { dueDateFromInput } from '@/domain/tasks';
import { useCurrentUser } from '@/features/auth/authContext';
import { errorMessage } from '@/services/api/client';
import { useCreateTask } from '@/services/api/mutations';
import { useCases, useUsers } from '@/services/api/queries';

const NO_CASE = '__none';

const schema = z.object({
  title: z.string().trim().min(1, 'Add a title.'),
  priority: z.enum(TASK_PRIORITIES),
  owner: z.string().min(1),
  caseId: z.string(),
  dueDate: z.string(),
});
type Values = z.infer<typeof schema>;

export function TaskFormDialog({
  open,
  onOpenChange,
  defaultCaseId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCaseId?: string;
}) {
  const user = useCurrentUser();
  const { data: users = [] } = useUsers();
  const { data: cases = [] } = useCases();
  const create = useCreateTask();
  const blank: Values = {
    title: '',
    priority: 'Medium',
    owner: user.name,
    caseId: defaultCaseId ?? NO_CASE,
    dueDate: '',
  };
  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: blank });

  useEffect(() => {
    if (open) reset(blank);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultCaseId]);

  const submit = handleSubmit(async (v) => {
    try {
      await create.mutateAsync({
        title: v.title.trim(),
        priority: v.priority,
        owner: v.owner,
        ...(v.caseId !== NO_CASE ? { caseId: v.caseId } : {}),
        // A due date means 17:00 local time on that day.
        ...(v.dueDate ? { dueDate: dueDateFromInput(v.dueDate) } : {}),
      });
      toast.success('Task added');
      onOpenChange(false);
    } catch (error) {
      setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle>New task</DialogTitle>
            <DialogDescription>Give it an owner and a due date so it shows up in the right queue.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <FormField label="Title" error={errors.title?.message} required>
              <Input autoFocus placeholder="e.g. Call bureau to confirm freeze" {...register('title')} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Priority">
                <Controller
                  control={control}
                  name="priority"
                  render={({ field }) => (
                    <SimpleSelect value={field.value} onValueChange={field.onChange} options={TASK_PRIORITIES} />
                  )}
                />
              </FormField>
              <FormField label="Due date">
                <Input type="date" {...register('dueDate')} />
              </FormField>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Assign to" hint="Tasks for the Advisor or Cyber Expert are logged on their behalf.">
                <Controller
                  control={control}
                  name="owner"
                  render={({ field }) => (
                    <SimpleSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      options={users.map((u) => ({ value: u.name, label: `${u.name} · ${u.role}` }))}
                    />
                  )}
                />
              </FormField>
              <FormField label="Case">
                <Controller
                  control={control}
                  name="caseId"
                  render={({ field }) => (
                    <SimpleSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      options={[
                        { value: NO_CASE, label: 'No case' },
                        ...cases
                          .filter((c) => c.status !== 'Closed')
                          .map((c) => ({ value: c.id, label: `${c.clientName} — ${c.incidentType}` })),
                      ]}
                    />
                  )}
                />
              </FormField>
            </div>
            {errors.root?.message && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {errors.root.message}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                onOpenChange(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Add task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
