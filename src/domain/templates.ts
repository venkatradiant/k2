// Client message templates: {{variable}} placeholders.
import type { AlertOutcome, Template } from '@/types/domain';

const VARIABLE = /\{\{\s*(\w+)\s*\}\}/g;

/** The {{variables}} used in a subject or body, in order, without repeats. */
export function templateVariables(...texts: string[]): string[] {
  const found = texts.join('\n').match(VARIABLE) ?? [];
  return [...new Set(found.map((v) => v.replace(/[{}\s]/g, '')))];
}

/** Fill in the variables we know; leave the others as {{name}} so they are easy to spot. */
export function fillTemplate(text: string, values: Readonly<Record<string, string | undefined>>): string {
  return text.replace(VARIABLE, (match, key: string) => values[key] ?? match);
}

/** Placeholders still unfilled, e.g. ["{{actionTaken}}"]. Empty when the text is ready to send. */
export const unfilledVariables = (...texts: string[]): string[] => texts.join('\n').match(VARIABLE) ?? [];

/** Split a body into text and variable parts so variables can be rendered as chips. */
export function splitVariables(content: string): { text: string; isVariable: boolean }[] {
  return content
    .split(/(\{\{\w+\}\})/g)
    .filter((p) => p !== '')
    .map((p) =>
      /^\{\{\w+\}\}$/.test(p) ? { text: p.slice(2, -2), isVariable: true } : { text: p, isVariable: false },
    );
}

export const NO_ACTION_TEMPLATE = 'No Action Required';
export const ACTION_TAKEN_TEMPLATE = 'Alert Update: Action Taken';

/** The template to start from for a given alert outcome (none for "Monitoring"). */
export function templateForOutcome(templates: readonly Template[], outcome: AlertOutcome): Template | undefined {
  if (outcome === 'No action required') return templates.find((t) => t.name === NO_ACTION_TEMPLATE);
  if (outcome === 'Action taken') return templates.find((t) => t.name === ACTION_TAKEN_TEMPLATE);
  return undefined;
}

/** Alert-outcome templates first, then every other template, otherwise in their saved order. */
export const templatesForAlertReply = (templates: readonly Template[]): Template[] =>
  [...templates].sort((a, b) => Number(b.type === 'Alert Outcome') - Number(a.type === 'Alert Outcome'));
