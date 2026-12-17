import { useId, type ReactNode } from 'react';
import { FieldContext } from './formFieldContext';
import { cn } from '@/utils/cn';

export interface FormFieldProps {
  label: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  /** Error message; marks the control aria-invalid and links the message to it. */
  error?: string | undefined;
  required?: boolean;
  /** Use a specific id for the control (otherwise one is generated). */
  id?: string;
  className?: string;
}

/**
 * A labelled form control. Gives the child control an id, links the label,
 * hint and error to it, and announces errors. Replaces the prototype's
 * label-only field where errors and "required" were visual only.
 */
export function FormField({ label, children, hint, error, required = false, id, className }: FormFieldProps) {
  const generated = useId();
  const controlId = id ?? `field-${generated}`;
  const labelId = `${controlId}-label`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label id={labelId} htmlFor={controlId} className="block text-[13px] font-medium leading-none">
        {label}
        {required && (
          <>
            <span aria-hidden className="ml-0.5 text-destructive">
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      <FieldContext.Provider
        value={{ id: controlId, labelId, ...(describedBy ? { describedBy } : {}), invalid: !!error, required }}
      >
        {children}
      </FieldContext.Provider>
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
