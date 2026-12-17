import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm, type DefaultValues } from 'react-hook-form';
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
import { Textarea } from '@/components/ui/Input';
import { SimpleSelect } from '@/components/ui/Select';
import { INCIDENT_TYPES, JOURNEYS, SEVERITIES } from '@/data/schemas/entities';
import { JOURNEY_LABEL } from '@/domain/journeys';
import { useCurrentUser } from '@/features/auth/authContext';
import { errorMessage } from '@/services/api/client';
import { useCreateCase } from '@/services/api/mutations';
import { useClients, useUsers } from '@/services/api/queries';

const schema = z.object({
  clientId: z.string().min(1, 'Choose a client.'),
  journey: z.enum(JOURNEYS),
  incidentType: z.enum(INCIDENT_TYPES, { error: 'Choose an incident type.' }),
  severity: z.enum(SEVERITIES),
  owner: z.string().min(1),
  summary: z.string(),
});
type Values = z.infer<typeof schema>;

export function CaseFormDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (id: string) => void;
}) {
  const user = useCurrentUser();
  const { data: clients = [] } = useClients();
  const { data: users = [] } = useUsers();
  const create = useCreateCase();
  const blank: DefaultValues<Values> = {
    clientId: '',
    journey: 'Pre-Victim',
    severity: 'Medium',
    owner: user.name,
    summary: '',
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
  }, [open]);

  const submit = handleSubmit(async (v) => {
    try {
      const created = await create.mutateAsync({
        clientId: v.clientId,
        journey: v.journey,
        incidentType: v.incidentType,
        severity: v.severity,
        status: 'Open',
        owner: v.owner,
        ...(v.summary.trim() ? { summary: v.summary.trim() } : {}),
      });
      toast.success('Case opened');
      onOpenChange(false);
      onCreated?.(created.id);
    } catch (error) {
      setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle>New case</DialogTitle>
            <DialogDescription>
              Open an incident for a client. You can add tasks and link alerts afterwards.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <FormField label="Client" error={errors.clientId?.message} required>
              <Controller
                control={control}
                name="clientId"
                render={({ field }) => (
                  <SimpleSelect
                    value={field.value}
                    onValueChange={field.onChange}
                    placeholder="Select a client…"
                    options={clients.map((c) => ({ value: c.id, label: `${c.name} · ${c.tier}` }))}
                  />
                )}
              />
            </FormField>
            <FormField
              label="Journey"
              hint="Pre-Victim Onboarding has 5 steps. Identity Theft Remediation has 10."
              required
            >
              <Controller
                control={control}
                name="journey"
                render={({ field }) => (
                  <SimpleSelect
                    value={field.value}
                    onValueChange={field.onChange}
                    options={JOURNEYS.map((j) => ({ value: j, label: JOURNEY_LABEL[j] }))}
                  />
                )}
              />
            </FormField>
            <FormField label="Incident type" error={errors.incidentType?.message} required>
              <Controller
                control={control}
                name="incidentType"
                render={({ field }) => (
                  <SimpleSelect
                    // RHF types the field as set, but it starts empty until the user chooses.
                    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
                    value={field.value ?? ''}
                    onValueChange={field.onChange}
                    placeholder="What happened?"
                    options={INCIDENT_TYPES}
                  />
                )}
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Severity">
                <Controller
                  control={control}
                  name="severity"
                  render={({ field }) => (
                    <SimpleSelect value={field.value} onValueChange={field.onChange} options={SEVERITIES} />
                  )}
                />
              </FormField>
              <FormField label="Owner">
                <Controller
                  control={control}
                  name="owner"
                  render={({ field }) => (
                    <SimpleSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      options={users.map((u) => u.name)}
                    />
                  )}
                />
              </FormField>
            </div>
            <FormField label="Summary" hint="What do we know so far? Keep sensitive details out.">
              <Textarea rows={3} placeholder="Brief description…" {...register('summary')} />
            </FormField>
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
              Open case
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
