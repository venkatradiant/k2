import { zodResolver } from '@hookform/resolvers/zod';
import { Check, Copy, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState, QueryState } from '@/components/common/States';
import { Button } from '@/components/ui/Button';
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input, Textarea } from '@/components/ui/Input';
import { Pill } from '@/components/ui/Pill';
import { SimpleSelect } from '@/components/ui/Select';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { DRAFT_TYPES } from '@/data/schemas/entities';
import { splitVariables, templateVariables } from '@/domain/templates';
import { errorMessage } from '@/services/api/client';
import { useDeleteTemplate, useSaveTemplate } from '@/services/api/mutations';
import { useTemplates } from '@/services/api/queries';
import type { Template } from '@/types/domain';

/** Show {{variables}} as chips inside the template body. */
function TemplateBody({ content }: { content: string }) {
  return (
    <div className="whitespace-pre-wrap text-sm leading-relaxed">
      {splitVariables(content).map((part, i) =>
        part.isVariable ? (
          <span key={i} className="rounded bg-primary/10 px-1 py-0.5 font-mono text-xs text-primary">
            <span className="sr-only">variable </span>
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </div>
  );
}

function VariableChips({ names }: { names: string[] }) {
  if (names.length === 0) return <span className="text-xs text-muted-foreground">None yet</span>;
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Variables">
      {names.map((v) => (
        <li key={v} className="rounded bg-muted px-1.5 py-0.5 font-mono text-2xs text-muted-foreground">
          {v}
        </li>
      ))}
    </ul>
  );
}

const schema = z.object({
  name: z.string().trim().min(1, 'Add a name.'),
  type: z.enum(DRAFT_TYPES),
  subject: z.string().trim().min(1, 'Add a subject.'),
  content: z.string().trim().min(1, 'Add a message.'),
  toneNotes: z.string(),
});
type Values = z.infer<typeof schema>;
const BLANK: Values = {
  name: '',
  type: 'Custom',
  subject: '',
  content: 'Dear {{clientName}},\n\n\n\nBest regards,\n{{consultantName}}',
  toneNotes: '',
};

function TemplateForm({
  open,
  initial,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  initial: Template | null;
  onOpenChange: (o: boolean) => void;
  onSaved: (t: Template) => void;
}) {
  const save = useSaveTemplate();
  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: BLANK });

  useEffect(() => {
    if (open)
      reset(
        initial
          ? {
              name: initial.name,
              type: initial.type,
              subject: initial.subject,
              content: initial.content,
              toneNotes: initial.toneNotes ?? '',
            }
          : BLANK,
      );
  }, [open, initial, reset]);

  const [subject, content] = watch(['subject', 'content']);
  const vars = templateVariables(subject, content);

  const submit = handleSubmit(async (v) => {
    try {
      const saved = await save.mutateAsync({
        ...(initial ? { id: initial.id } : {}),
        name: v.name.trim(),
        type: v.type,
        subject: v.subject.trim(),
        content: v.content,
        ...(v.toneNotes.trim() ? { toneNotes: v.toneNotes.trim() } : {}),
      });
      toast.success(initial ? 'Template saved' : 'Template added');
      onSaved(saved);
    } catch (error) {
      setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <form onSubmit={(e) => void submit(e)} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{initial ? 'Edit template' : 'New template'}</DialogTitle>
            <DialogDescription>
              Write the wording once. Put a variable in double curly brackets, such as {'{{clientName}}'}, and it is
              filled in when the message is drafted.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" error={errors.name?.message} required>
              <Input {...register('name')} />
            </FormField>
            <FormField label="Type">
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <SimpleSelect value={field.value} onValueChange={field.onChange} options={DRAFT_TYPES} />
                )}
              />
            </FormField>
          </div>
          <FormField label="Subject" error={errors.subject?.message} required>
            <Input {...register('subject')} />
          </FormField>
          <FormField label="Message" error={errors.content?.message} required>
            <Textarea rows={9} {...register('content')} />
          </FormField>
          <FormField label="Tone notes" hint="How the message should sound. Shown to whoever uses the template.">
            <Input {...register('toneNotes')} />
          </FormField>
          <div>
            <p className="text-[13px] font-medium">Variables found</p>
            <div className="mt-1.5" aria-live="polite">
              <VariableChips names={vars} />
            </div>
          </div>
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
              {initial ? 'Save changes' : 'Add template'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TemplateLibrary({
  templates,
  creating,
  setCreating,
}: {
  templates: Template[];
  creating: boolean;
  setCreating: (open: boolean) => void;
}) {
  const remove = useDeleteTemplate();
  const [openId, setOpenId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Template | null>(null);
  const [deleting, setDeleting] = useState<Template | null>(null);
  const [copied, setCopied] = useState(false);
  const open = templates.find((t) => t.id === openId) ?? null;

  const copy = async (t: Template) => {
    try {
      await navigator.clipboard.writeText(`Subject: ${t.subject}\n\n${t.content}`);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      toast.error('Couldn’t access the clipboard');
    }
  };

  return (
    <>
      {templates.length === 0 ? (
        <div className="surface">
          <EmptyState
            icon={FileText}
            title="No templates yet"
            description="Add the wording you send most often."
            action={
              <Button
                size="sm"
                onClick={() => {
                  setCreating(true);
                }}
              >
                <Plus aria-hidden /> New template
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => {
                  setOpenId(t.id);
                }}
                className="surface-interactive focus-ring flex h-full w-full flex-col p-5 text-left"
              >
                <span className="flex w-full items-start justify-between gap-3">
                  <span
                    aria-hidden
                    className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"
                  >
                    <FileText className="size-4" />
                  </span>
                  <Pill tone="gray" dot={false}>
                    {t.type}
                  </Pill>
                </span>
                <span className="mt-4 block font-semibold">{t.name}</span>
                <span className="mt-1 line-clamp-1 block text-sm text-muted-foreground">{t.subject}</span>
                {t.toneNotes && (
                  <span className="mt-3 line-clamp-2 block text-xs text-muted-foreground">Tone: {t.toneNotes}</span>
                )}
                <span className="mt-auto block pt-4 text-xs text-muted-foreground">{t.variables.length} variables</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={!!open}
        onOpenChange={(o) => {
          if (!o) setOpenId(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.name}</DialogTitle>
                <DialogDescription>{open.toneNotes ?? open.type}</DialogDescription>
              </DialogHeader>
              <div className="rounded-lg border">
                <div className="border-b border-border/70 px-4 py-2.5 text-sm">
                  <span className="text-muted-foreground">Subject: </span>
                  <span className="font-medium">{open.subject}</span>
                </div>
                <div className="max-h-[50vh] overflow-y-auto p-4">
                  <TemplateBody content={open.content} />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <VariableChips names={open.variables} />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="destructive-outline"
                    size="sm"
                    onClick={() => {
                      setDeleting(open);
                    }}
                  >
                    <Trash2 aria-hidden /> Delete
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditing(open);
                    }}
                  >
                    <Pencil aria-hidden /> Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => void copy(open)}>
                    {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                    <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <TemplateForm
        open={creating}
        initial={null}
        onOpenChange={setCreating}
        onSaved={(t) => {
          setCreating(false);
          setOpenId(t.id);
        }}
      />
      <TemplateForm
        open={!!editing}
        initial={editing}
        onOpenChange={(o) => {
          if (!o) setEditing(null);
        }}
        onSaved={() => {
          setEditing(null);
        }}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => {
          if (!o) setDeleting(null);
        }}
        title={`Delete “${deleting?.name ?? ''}”?`}
        description="The template is removed for everyone. Messages already sent with it stay in each client’s communication history."
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success('Template deleted');
              setOpenId(null);
              setDeleting(null);
            },
          });
        }}
      />
    </>
  );
}

export default function TemplatesPage() {
  const templates = useTemplates();
  const [creating, setCreating] = useState(false);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Templates"
        description="Approved wording for client messages. Variables are filled in when you draft."
        actions={
          <Button
            onClick={() => {
              setCreating(true);
            }}
          >
            <Plus aria-hidden /> New template
          </Button>
        }
      />
      <QueryState query={templates} loading={<PageSkeleton label="Loading templates" />}>
        {(list) => <TemplateLibrary templates={list} creating={creating} setCreating={setCreating} />}
      </QueryState>
    </div>
  );
}
