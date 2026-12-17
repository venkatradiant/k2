// New client intake: household details, then "already a victim?" routes the
// household into Pre-Victim Onboarding or Identity Theft Remediation.
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { Controller, useForm, type Control } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { CheckboxField } from '@/components/ui/Checkbox';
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
import {
  CLIENT_TIERS,
  CONTACT_CADENCES,
  JOURNEYS,
  REGIONS,
  SENSITIVITY_LEVELS,
  SERVICE_TIERS,
} from '@/data/schemas/entities';
import { JOURNEY_LABEL, SERVICE_TIER_LABELS, residencyNote, stepsFor } from '@/domain/journeys';
import { errorMessage } from '@/services/api/client';
import { useIntake } from '@/services/api/mutations';
import type { Journey } from '@/types/domain';
import { cn } from '@/utils/cn';
import { fromDateInput } from '@/utils/format';

const CONTACT_OPTIONS = ['Secure Email', 'Phone', 'Secure Portal', 'In Person'] as const;

const schema = z.object({
  name: z.string().trim().min(1, 'Enter the household name.'),
  principalContact: z.string(),
  dateOfBirth: z.string(),
  email: z.union([z.literal(''), z.email('Enter a valid email address.')]),
  phone: z.string(),
  referringFirm: z.string(),
  region: z.enum(REGIONS),
  city: z.string(),
  serviceTier: z.enum(SERVICE_TIERS),
  tier: z.enum(CLIENT_TIERS),
  sensitivityLevel: z.enum(SENSITIVITY_LEVELS),
  cadence: z.enum(CONTACT_CADENCES),
  preferredContact: z.enum(CONTACT_OPTIONS),
  vip: z.boolean(),
  agreementSigned: z.boolean(),
  journey: z.enum(JOURNEYS),
});
type Values = z.infer<typeof schema>;

const BLANK: Values = {
  name: '',
  principalContact: '',
  dateOfBirth: '',
  email: '',
  phone: '',
  referringFirm: '',
  region: 'United States',
  city: '',
  serviceTier: 'Tier I',
  tier: 'Ultra-HNW',
  sensitivityLevel: 'High',
  cadence: 'Quarterly',
  preferredContact: 'Secure Email',
  vip: false,
  agreementSigned: false,
  journey: 'Pre-Victim',
};

const householdLabel = (name: string) => (/household$/i.test(name.trim()) ? name.trim() : `${name.trim()} household`);

function Pick<K extends 'region' | 'serviceTier' | 'tier' | 'sensitivityLevel' | 'cadence' | 'preferredContact'>({
  control,
  name,
  options,
}: {
  control: Control<Values>;
  name: K;
  options: readonly (Values[K] | { value: Values[K]; label: string })[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => <SimpleSelect value={field.value} onValueChange={field.onChange} options={options} />}
    />
  );
}

function JourneyChoice({ value, onChange }: { value: Journey; onChange: (j: Journey) => void }) {
  const choices: [Journey, string, string, string][] = [
    ['Pre-Victim', 'No', 'Not yet a victim', 'Enroll in Pre-Victim Onboarding (5-step track).'],
    ['Identity Theft', 'Yes', 'Active incident', 'Route into Identity Theft Remediation (10-step track).'],
  ];
  return (
    <fieldset className="border-t border-border/70 pt-4">
      <legend className="text-sm font-semibold">Has the client already experienced identity theft?</legend>
      <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Already a victim?">
        {choices.map(([j, answer, title, desc]) => (
          <button
            key={j}
            type="button"
            role="radio"
            aria-checked={value === j}
            onClick={() => {
              onChange(j);
            }}
            className={cn(
              'rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              value === j ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'hover:bg-accent/60',
            )}
          >
            <span className="eyebrow block">{answer}</span>
            <span className="mt-1 block text-sm font-semibold">{title}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{desc}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

export function ClientIntakeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const intake = useIntake();
  const [step, setStep] = useState<'details' | 'confirm'>('details');
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: BLANK });
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = form;
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      reset(BLANK);
      setStep('details');
      setSubmitError(null);
    }
  }, [open, reset]);

  const v = watch();

  const create = async () => {
    setSubmitError(null);
    try {
      const { caseId } = await intake.mutateAsync({
        name: v.name.trim(),
        region: v.region,
        serviceTier: v.serviceTier,
        tier: v.tier,
        sensitivityLevel: v.sensitivityLevel,
        cadence: v.cadence,
        preferredContact: v.preferredContact,
        vip: v.vip,
        agreementSigned: v.agreementSigned,
        journey: v.journey,
        ...(v.principalContact.trim() ? { principalContact: v.principalContact.trim() } : {}),
        ...(v.dateOfBirth ? { dateOfBirth: fromDateInput(v.dateOfBirth) } : {}),
        ...(v.email.trim() ? { email: v.email.trim() } : {}),
        ...(v.phone.trim() ? { phone: v.phone.trim() } : {}),
        ...(v.referringFirm.trim() ? { referringFirm: v.referringFirm.trim() } : {}),
        ...(v.city.trim() ? { city: v.city.trim() } : {}),
      });
      toast.success('Client and case created', { description: `${JOURNEY_LABEL[v.journey]}, starting at Step 1.` });
      onOpenChange(false);
      void navigate(`/cases/${caseId}`);
    } catch (error) {
      setSubmitError(errorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        {step === 'details' ? (
          <form
            onSubmit={(e) =>
              void handleSubmit(() => {
                setStep('confirm');
              })(e)
            }
            noValidate
            className="grid gap-5"
          >
            <DialogHeader>
              <DialogTitle>New client intake</DialogTitle>
              <DialogDescription>
                Capture the household details, then answer one question to route the client into the right journey. Use
                a code name where needed.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Household name" error={errors.name?.message} required>
                <Input autoFocus placeholder="e.g. Ellison" {...register('name')} />
              </FormField>
              <FormField label="Principal contact name">
                <Input placeholder="Optional" {...register('principalContact')} />
              </FormField>
              <FormField
                label="Principal's date of birth"
                hint="Used for a birthday reminder, so the team can send a card."
              >
                <Input type="date" {...register('dateOfBirth')} />
              </FormField>
              <FormField label="Contact email" error={errors.email?.message}>
                <Input type="email" autoComplete="off" placeholder="Optional" {...register('email')} />
              </FormField>
              <FormField label="Contact phone">
                <Input type="tel" autoComplete="off" placeholder="Optional" {...register('phone')} />
              </FormField>
              <FormField label="Referring firm / advisor">
                <Input placeholder="Optional" {...register('referringFirm')} />
              </FormField>
              <FormField label="Service tier">
                <Pick
                  control={control}
                  name="serviceTier"
                  options={SERVICE_TIERS.map((t) => ({ value: t, label: `${t}: ${SERVICE_TIER_LABELS[t]}` }))}
                />
              </FormField>
              <FormField label="Country / region">
                <Pick control={control} name="region" options={REGIONS} />
              </FormField>
              <FormField label="City">
                <Input placeholder="Optional" {...register('city')} />
              </FormField>
            </div>
            <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground" aria-live="polite">
              {residencyNote(v.region)}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Client type">
                <Pick control={control} name="tier" options={CLIENT_TIERS} />
              </FormField>
              <FormField label="Sensitivity">
                <Pick control={control} name="sensitivityLevel" options={SENSITIVITY_LEVELS} />
              </FormField>
              <FormField label="Check-in cadence">
                <Pick control={control} name="cadence" options={CONTACT_CADENCES} />
              </FormField>
              <FormField label="Preferred contact">
                <Pick control={control} name="preferredContact" options={CONTACT_OPTIONS} />
              </FormField>
            </div>
            <div className="flex flex-col gap-2">
              <CheckboxField
                label="VIP / high-profile client"
                checked={v.vip}
                onCheckedChange={(c) => {
                  setValue('vip', c);
                }}
              />
              <CheckboxField
                label="Client has signed the engagement agreement"
                checked={v.agreementSigned}
                onCheckedChange={(c) => {
                  setValue('agreementSigned', c);
                }}
              />
            </div>
            <JourneyChoice
              value={v.journey}
              onChange={(j) => {
                setValue('journey', j);
              }}
            />
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                }}
              >
                Cancel
              </Button>
              <Button type="submit">Continue</Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="grid gap-5">
            <DialogHeader>
              <DialogTitle>Confirm new case</DialogTitle>
              <DialogDescription>
                {householdLabel(v.name)} will be enrolled in <strong>{JOURNEY_LABEL[v.journey]}</strong> (
                {stepsFor(v.journey).length}-step track), starting at Step 1.
              </DialogDescription>
            </DialogHeader>
            <dl className="divide-y divide-border/60 rounded-lg border px-4 py-1">
              <Row label="Principal">{v.principalContact.trim() || v.name.trim()}</Row>
              <Row label="Contact">{[v.email, v.phone].filter((x) => x.trim()).join(' · ') || 'Not provided'}</Row>
              <Row label="Referring firm">{v.referringFirm.trim() || 'Not provided'}</Row>
              <Row label="Location">{[v.city, v.region].filter((x) => x.trim()).join(', ')}</Row>
              <Row label="Service tier">
                {v.serviceTier}: {SERVICE_TIER_LABELS[v.serviceTier]}
              </Row>
              <Row label="Client type">{v.tier}</Row>
              <Row label="VIP / high-profile">{v.vip ? 'Yes' : 'No'}</Row>
              <Row label="Engagement agreement">{v.agreementSigned ? 'Signed' : 'Not signed'}</Row>
              <Row label="Journey">
                {JOURNEY_LABEL[v.journey]}{' '}
                <button
                  type="button"
                  className="ml-2 rounded text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => {
                    setValue('journey', v.journey === 'Pre-Victim' ? 'Identity Theft' : 'Pre-Victim');
                  }}
                >
                  Change track
                </button>
              </Row>
            </dl>
            <p className="text-xs text-muted-foreground">{residencyNote(v.region)}</p>
            {submitError && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {submitError}
              </p>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setStep('details');
                }}
              >
                Edit details
              </Button>
              <Button onClick={() => void create()} loading={intake.isPending}>
                Create case
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
