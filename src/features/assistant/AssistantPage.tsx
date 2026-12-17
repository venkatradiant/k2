import {
  ArrowUp,
  Briefcase,
  FileText,
  Mic,
  Paperclip,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
  Workflow,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Markdown } from '@/components/common/Markdown';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Textarea } from '@/components/ui/Input';
import { Tooltip } from '@/components/ui/Menu';
import { SimpleSelect } from '@/components/ui/Select';
import { CANNED_REPLIES, STARTER_PROMPTS } from '@/domain/assistant';
import { isOverdue } from '@/domain/tasks';
import { useCurrentUser } from '@/features/auth/authContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { createId } from '@/domain/ids';
import { errorMessage } from '@/services/api/client';
import { useAskAssistant, useCreateDraft } from '@/services/api/mutations';
import { useAlerts, useCases, useClients, useTasks } from '@/services/api/queries';
import type { ChatAction, ChatContext, ChatMessage } from '@/types/domain';
import { cn } from '@/utils/cn';
import { firstName, initials } from '@/utils/format';
import { useSpeechInput } from './useSpeechInput';

const starterIcons = [Sparkles, Workflow, Briefcase, FileText];

function AtlasAvatar() {
  return (
    <div
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm"
    >
      <Sparkles className="size-4" />
    </div>
  );
}

export default function AssistantPage() {
  useDocumentTitle('Ask Atlas');
  const navigate = useNavigate();
  const user = useCurrentUser();
  const [params] = useSearchParams();
  const { data: cases = [] } = useCases();
  const { data: clients = [] } = useClients();
  const { data: alerts = [] } = useAlerts();
  const { data: tasks = [] } = useTasks();
  const ask = useAskAssistant();
  const createDraft = useCreateDraft();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [context, setContext] = useState<ChatContext | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mic = useSpeechInput(setInput);
  const loading = ask.isPending;
  const hasConversation = messages.some((m) => m.role === 'user');

  // Deep link from a case page: /ai?case=<id> attaches that case.
  const caseParam = params.get('case');
  const linkedCase = caseParam ? cases.find((c) => c.id === caseParam) : undefined;
  useEffect(() => {
    if (linkedCase)
      setContext({ caseId: linkedCase.id, clientId: linkedCase.clientId, clientName: linkedCase.clientName });
  }, [linkedCase]);

  const live = useMemo(
    () => ({
      untriaged: alerts.filter((a) => a.status === 'New').length,
      overdue: tasks.filter((t) => isOverdue(t)).length,
      slaRisk: cases.filter((c) => c.status !== 'Closed' && c.slaRisk === 'risk').length,
    }),
    [alerts, tasks, cases],
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  // Grow the composer with its content, up to 200px.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  const send = (preset?: string) => {
    const text = (preset ?? input).trim();
    if (!text || loading) return;
    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: createId('user'), role: 'user', content: text, timestamp: new Date(), ...(context ? { context } : {}) },
    ]);
    ask.mutate(
      { text, ...(context ? { context } : {}) },
      {
        onSuccess: (reply) => {
          setMessages((prev) => [...prev, reply]);
        },
        onError: (error) => {
          setMessages((prev) => [
            ...prev,
            {
              id: createId('error'),
              role: 'assistant',
              content: `I couldn't answer that: ${errorMessage(error)} Please try again.`,
              timestamp: new Date(),
            },
          ]);
        },
      },
    );
  };

  const runAction = (action: ChatAction) => {
    if (action.type === 'open_page' && action.payload.path) void navigate(action.payload.path);
    if (action.type === 'create_draft') {
      const client = clients.find((c) => c.id === action.payload.clientId);
      if (!client) return;
      createDraft.mutate(
        {
          clientId: client.id,
          type: 'Status Update',
          subject: 'Weekly status update',
          content: CANNED_REPLIES.statusUpdate,
        },
        {
          onSuccess: () =>
            toast.success('Draft saved', { description: `Saved to ${client.name}’s drafts. Review before sending.` }),
        },
      );
    }
  };

  const reset = () => {
    setMessages([]);
    setContext(null);
  };

  const contextCase = context?.caseId ? cases.find((c) => c.id === context.caseId) : undefined;

  return (
    <div className="flex h-[calc(100dvh-9rem)] min-h-[540px] gap-6 lg:h-[calc(100dvh-10rem)]">
      <section aria-labelledby="atlas-heading" className="surface flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border/70 px-5">
          <div className="flex items-center gap-2.5">
            <AtlasAvatar />
            <div className="leading-tight">
              <h1 id="atlas-heading" tabIndex={-1} data-page-heading className="text-sm font-semibold">
                Ask Atlas
              </h1>
              <p className="text-xs text-muted-foreground">Triage, research, and drafting</p>
            </div>
          </div>
          {hasConversation && (
            <Button variant="ghost" size="sm" onClick={reset} className="text-muted-foreground">
              <RotateCcw aria-hidden /> New chat
            </Button>
          )}
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {!hasConversation ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center px-6 pb-8 pt-12 text-center sm:pt-16">
              <div
                aria-hidden
                className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20"
              >
                <Sparkles className="size-6" />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">How can I help, {firstName(user.name)}?</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Ask about a case, triage an alert, or draft a client update.
              </p>
              <ul className="mt-8 grid w-full gap-3 sm:grid-cols-2">
                {STARTER_PROMPTS.map((s, i) => {
                  const Icon = starterIcons[i % starterIcons.length] ?? Sparkles;
                  return (
                    <li key={s.label}>
                      <button
                        type="button"
                        onClick={() => {
                          send(s.prompt);
                        }}
                        className="surface-interactive focus-ring flex h-full w-full items-start gap-3 p-4 text-left"
                      >
                        <span
                          aria-hidden
                          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
                        >
                          <Icon className="size-4" />
                        </span>
                        <span>
                          <span className="block text-sm font-medium">{s.label}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">{s.prompt}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <ol
              className="mx-auto max-w-3xl space-y-6 px-5 py-6"
              aria-label="Conversation"
              aria-live="polite"
              aria-relevant="additions"
            >
              {messages.map((m) =>
                m.role === 'user' ? (
                  <li key={m.id} className="flex animate-fade-in justify-end gap-3">
                    <div className="max-w-[80%] rounded-2xl rounded-tr-md bg-primary px-4 py-2.5 text-sm text-primary-foreground">
                      <span className="sr-only">You said: </span>
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    </div>
                    <div
                      aria-hidden
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
                    >
                      {initials(user.name)}
                    </div>
                  </li>
                ) : (
                  <li key={m.id} className="flex animate-fade-in gap-3">
                    <AtlasAvatar />
                    <div className="min-w-0 flex-1 pt-1">
                      <span className="sr-only">Atlas replied: </span>
                      <Markdown content={m.content} />
                      {m.actions && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {m.actions.map((a) => (
                            <Button
                              key={a.label}
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                runAction(a);
                              }}
                            >
                              {a.label}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                ),
              )}
              {loading && (
                <li className="flex gap-3" role="status">
                  <AtlasAvatar />
                  <div className="flex items-center gap-1 pt-3">
                    <span className="sr-only">Atlas is thinking…</span>
                    {[0, 150, 300].map((d) => (
                      <span
                        key={d}
                        aria-hidden
                        className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60"
                        style={{ animationDelay: `${d}ms` }}
                      />
                    ))}
                  </div>
                </li>
              )}
            </ol>
          )}
        </div>

        <div className="shrink-0 border-t border-border/70 bg-card p-4">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-xl border border-input bg-background shadow-sm transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-ring/30">
              {context && (
                <div className="flex items-center gap-2 px-3 pt-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                    {context.caseId ? (
                      <Briefcase className="size-3" aria-hidden />
                    ) : (
                      <User className="size-3" aria-hidden />
                    )}
                    <span className="sr-only">Context: </span>
                    {context.clientName}
                    {contextCase && ` · ${contextCase.incidentType}`}
                    <button
                      type="button"
                      onClick={() => {
                        setContext(null);
                      }}
                      className="ml-0.5 rounded p-0.5 hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Remove context"
                    >
                      <X className="size-3" aria-hidden />
                    </button>
                  </span>
                </div>
              )}
              <Textarea
                ref={inputRef}
                aria-label="Message Ask Atlas"
                aria-describedby="composer-hint"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                placeholder={
                  context
                    ? `Ask about ${context.clientName ?? 'this record'}…`
                    : 'Ask anything about your cases, clients, or alerts…'
                }
                className="min-h-[48px] resize-none border-0 bg-transparent px-3.5 py-3 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              />
              <div className="flex items-center justify-between px-2 pb-2">
                <div className="flex items-center gap-0.5">
                  <Tooltip content="Attach a client or case">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground"
                      onClick={() => {
                        setContextOpen(true);
                      }}
                      aria-label="Attach context"
                    >
                      <Paperclip aria-hidden />
                    </Button>
                  </Tooltip>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className={cn(
                      'text-muted-foreground',
                      mic.state === 'listening' && 'pulse-recording bg-destructive/10 text-destructive',
                    )}
                    onClick={mic.toggle}
                    disabled={mic.state === 'unsupported' || mic.state === 'denied'}
                    aria-pressed={mic.state === 'listening'}
                    aria-label={
                      mic.state === 'unsupported'
                        ? 'Voice input (not supported in this browser)'
                        : mic.state === 'denied'
                          ? 'Voice input (microphone blocked)'
                          : mic.state === 'listening'
                            ? 'Stop voice input'
                            : 'Voice input — audio isn’t saved'
                    }
                  >
                    <Mic aria-hidden />
                  </Button>
                </div>
                <div className="flex items-center gap-3">
                  <span id="composer-hint" className="hidden text-2xs text-muted-foreground sm:inline">
                    Enter to send · Shift+Enter for new line
                  </span>
                  <Button
                    size="icon-sm"
                    className="rounded-lg"
                    onClick={() => {
                      send();
                    }}
                    disabled={!input.trim() || loading}
                    aria-label="Send"
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                </div>
              </div>
            </div>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-2xs text-muted-foreground">
              <ShieldCheck className="size-3 shrink-0" aria-hidden /> Suggestions only. Review everything before acting
              — drafts are never sent from here.
            </p>
          </div>
        </div>
      </section>

      <aside aria-label="Context and live numbers" className="hidden w-72 shrink-0 flex-col gap-4 xl:flex">
        <div className="surface p-4">
          <h2 className="eyebrow">Context</h2>
          {context ? (
            <div className="mt-3 space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Client</p>
                <p className="font-medium">{context.clientName}</p>
              </div>
              {contextCase && (
                <div>
                  <p className="text-xs text-muted-foreground">Case</p>
                  <Link to={`/cases/${contextCase.id}`} className="font-medium text-primary hover:underline">
                    {contextCase.incidentType}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {contextCase.status} · {contextCase.severity} severity
                  </p>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => {
                  setContext(null);
                }}
              >
                Clear context
              </Button>
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-sm text-muted-foreground">
                Attach a client or case to get answers grounded in that record.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full"
                onClick={() => {
                  setContextOpen(true);
                }}
              >
                <Paperclip aria-hidden /> Attach context
              </Button>
            </div>
          )}
        </div>
        <div className="surface p-4">
          <h2 className="eyebrow">Right now</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {[
              { label: 'Cases at SLA risk', value: live.slaRisk, path: '/cases?sla=risk', bad: live.slaRisk > 0 },
              { label: 'Alerts to triage', value: live.untriaged, path: '/alerts', bad: false },
              { label: 'Overdue tasks', value: live.overdue, path: '/tasks?view=overdue', bad: live.overdue > 0 },
            ].map((r) => (
              <li key={r.label}>
                <Link
                  to={r.path}
                  className="-mx-2 flex w-full items-center justify-between rounded-md px-2 py-1.5 hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:outline-none"
                >
                  <span className="text-muted-foreground">{r.label}</span>
                  <span className={cn('tabular font-semibold', r.bad && 'text-destructive')}>{r.value}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <Dialog open={contextOpen} onOpenChange={setContextOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Attach context</DialogTitle>
            <DialogDescription>Atlas will focus its answers on this record.</DialogDescription>
          </DialogHeader>
          <FormField label="Case">
            <SimpleSelect
              value=""
              placeholder="Choose an open case…"
              onValueChange={(id) => {
                const k = cases.find((c) => c.id === id);
                if (k) {
                  setContext({ caseId: k.id, clientId: k.clientId, clientName: k.clientName });
                  setContextOpen(false);
                }
              }}
              options={cases
                .filter((c) => c.status !== 'Closed')
                .map((c) => ({ value: c.id, label: `${c.clientName} — ${c.incidentType}` }))}
            />
          </FormField>
          <p className="relative text-center text-xs text-muted-foreground before:absolute before:left-0 before:top-1/2 before:h-px before:w-full before:bg-border">
            <span className="relative bg-card px-2">or</span>
          </p>
          <FormField label="Client">
            <SimpleSelect
              value=""
              placeholder="Choose a client…"
              onValueChange={(id) => {
                const c = clients.find((x) => x.id === id);
                if (c) {
                  setContext({ clientId: c.id, clientName: c.name });
                  setContextOpen(false);
                }
              }}
              options={clients
                .filter((c) => c.status === 'Active')
                .map((c) => ({ value: c.id, label: `${c.name} · ${c.tier}` }))}
            />
          </FormField>
        </DialogContent>
      </Dialog>
    </div>
  );
}
