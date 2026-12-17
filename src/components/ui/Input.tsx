import type { ComponentProps } from 'react';
import { cn } from '@/utils/cn';
import { useFieldProps } from './formFieldContext';

export const inputClass =
  'flex h-9 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive';

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  const field = useFieldProps(props);
  return <input type={type} className={cn(inputClass, className)} {...props} {...field} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  const field = useFieldProps(props);
  return (
    <textarea className={cn(inputClass, 'h-auto min-h-[72px] py-2 leading-relaxed', className)} {...props} {...field} />
  );
}
