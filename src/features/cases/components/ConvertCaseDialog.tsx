import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { CONVERSION_SOURCES } from '@/data/schemas/entities';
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
import { errorMessage } from '@/services/api/client';
import type { ConversionSource } from '@/types/domain';

const schema = z.object({
  source: z.enum(CONVERSION_SOURCES),
  reason: z.string().trim().min(1, 'Say what happened.'),
});
type Values = z.infer<typeof schema>;

export interface ConvertCaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientName: string;
  defaultSource?: ConversionSource;
  defaultReason?: string;
  /** Performs the conversion (directly on a case, or by escalating an alert). */
  onConvert: (values: Values) => Promise<unknown>;
  onConverted?: () => void;
}

/** Move a Pre-Victim case to the 10-step Identity Theft track, keeping its history. */
export function ConvertCaseDialog({
  open,
  onOpenChange,
  clientName,
  defaultSource = 'Manual entry',
  defaultReason = '',
  onConvert,
  onConverted,
}: ConvertCaseDialogProps) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { source: defaultSource, reason: defaultReason },
  });

  useEffect(() => {
    if (open) reset({ source: defaultSource, reason: defaultReason });
  }, [open, defaultSource, defaultReason, reset]);

  const submit = handleSubmit(async (values) => {
    try {
      await onConvert(values);
      toast.success('Converted to Identity Theft Remediation', {
        description: `${clientName} is now on Step 1 of 10. History preserved.`,
      });
      onOpenChange(false);
      onConverted?.();
    } catch (error) {
      setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Convert to Identity Theft Remediation</DialogTitle>
            <DialogDescription>
              {clientName} moves from the 5-step Pre-Victim track to the 10-step Identity Theft track, starting at Step
              1. The case history is kept.
            </DialogDescription>
          </DialogHeader>
          <FormField label="Triggered from" required>
            <Controller
              control={control}
              name="source"
              render={({ field }) => (
                <SimpleSelect value={field.value} onValueChange={field.onChange} options={CONVERSION_SOURCES} />
              )}
            />
          </FormField>
          <FormField label="Reason for conversion" error={errors.reason?.message} required>
            <Textarea rows={3} placeholder="What happened? Keep sensitive details out." {...register('reason')} />
          </FormField>
          {errors.root?.message && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {errors.root.message}
            </p>
          )}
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
              Confirm conversion
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
