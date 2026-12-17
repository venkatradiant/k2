// Email the client straight from an alert (for example "no action required"),
// then dismiss the alert. The message and the outcome are kept in the client's
// communication history.
import { Mail } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ALERT_OUTCOMES } from '@/data/schemas/entities';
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
import { Input, Textarea } from '@/components/ui/Input';
import { SimpleSelect } from '@/components/ui/Select';
import {
  fillTemplate,
  NO_ACTION_TEMPLATE,
  templateForOutcome,
  templatesForAlertReply,
  unfilledVariables,
} from '@/domain/templates';
import { useCurrentUser } from '@/features/auth/authContext';
import { errorMessage } from '@/services/api/client';
import { useReplyToAlert } from '@/services/api/mutations';
import { useClients, useTemplates } from '@/services/api/queries';
import type { Alert, AlertOutcome } from '@/types/domain';

export function ReplyToClientDialog({
  alert,
  onOpenChange,
}: {
  alert: Alert | null;
  onOpenChange: (open: boolean) => void;
}) {
  const user = useCurrentUser();
  const { data: templates = [] } = useTemplates();
  const { data: clients = [] } = useClients();
  const reply = useReplyToAlert();
  const client = clients.find((c) => c.id === alert?.clientId);
  const choices = useMemo(() => templatesForAlertReply(templates), [templates]);
  const errorId = useId();

  const [templateId, setTemplateId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [outcome, setOutcome] = useState<AlertOutcome>('No action required');
  const [dismissAfter, setDismissAfter] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const values = useMemo(
    () => ({
      clientName: client?.principalContact ?? client?.name,
      alertType: alert?.type,
      alertTitle: alert?.title,
      consultantName: user.name,
    }),
    [client, alert, user.name],
  );

  const applyTemplate = (id: string) => {
    setTemplateId(id);
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    setSubject(fillTemplate(t.subject, values));
    setBody(fillTemplate(t.content, values));
  };

  // Each reply starts from the "no action required" wording.
  const alertId = alert?.id;
  useEffect(() => {
    if (!alertId) return;
    setOutcome('No action required');
    setDismissAfter(true);
    setError(null);
    const first = templates.find((t) => t.name === NO_ACTION_TEMPLATE) ?? choices[0];
    if (first) {
      setTemplateId(first.id);
      setSubject(fillTemplate(first.subject, values));
      setBody(fillTemplate(first.content, values));
    }
    // Only when a different alert is opened (or templates first arrive).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alertId, templates.length]);

  const changeOutcome = (o: AlertOutcome) => {
    setOutcome(o);
    setDismissAfter(o !== 'Monitoring');
    const match = templateForOutcome(templates, o);
    if (match) applyTemplate(match.id);
  };

  if (!alert) return null;
  const unfilled = unfilledVariables(subject, body);
  const canSend = !!client && subject.trim() !== '' && body.trim() !== '' && unfilled.length === 0;

  const send = () => {
    if (!canSend) return;
    setError(null);
    reply.mutate(
      { id: alert.id, templateId, subject: subject.trim(), body: body.trim(), outcome, dismiss: dismissAfter },
      {
        onSuccess: () => {
          toast.success(`Email sent to ${client.name}`, {
            description: `Saved in the communication history${dismissAfter ? ', and the alert is dismissed' : ''}.`,
          });
          onOpenChange(false);
        },
        onError: (e) => {
          setError(errorMessage(e));
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Email {client?.name ?? 'the client'}</DialogTitle>
          <DialogDescription>
            Tell the client what was decided about this alert. The email and the outcome are saved in their
            communication history.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <p className="rounded-md bg-muted/60 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Alert: </span>
            <span className="font-medium">{alert.title}</span>
            <span className="text-muted-foreground"> · {alert.type}</span>
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Outcome">
              <SimpleSelect value={outcome} onValueChange={changeOutcome} options={ALERT_OUTCOMES} />
            </FormField>
            <FormField label="Template">
              <SimpleSelect
                value={templateId}
                onValueChange={applyTemplate}
                placeholder="Choose a template"
                options={choices.map((t) => ({ value: t.id, label: t.name }))}
              />
            </FormField>
          </div>
          <div className="space-y-1">
            <p className="text-[13px] font-medium">To</p>
            <p className="text-sm">
              {client?.principalContact ?? client?.name}{' '}
              <span className="text-muted-foreground">· {client?.preferredContact ?? 'Email'}</span>
            </p>
          </div>
          <FormField label="Subject" required>
            <Input
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
              }}
            />
          </FormField>
          <FormField label="Message" required>
            <Textarea
              rows={9}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
              }}
            />
          </FormField>
          {unfilled.length > 0 && (
            <p className="text-xs font-medium text-warning" role="status">
              Fill in {unfilled.join(', ')} before sending.
            </p>
          )}
          <CheckboxField
            label="Dismiss the alert after sending"
            checked={dismissAfter}
            onCheckedChange={setDismissAfter}
          />
          {error && (
            <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
              {error}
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
          <Button onClick={send} disabled={!canSend} loading={reply.isPending}>
            {!reply.isPending && <Mail aria-hidden />} Send email
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
