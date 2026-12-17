import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/utils/cn';
import { inputClass } from './Input';
import { useFormField } from './formFieldContext';

export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Trigger>) {
  const field = useFormField();
  return (
    <SelectPrimitive.Trigger
      className={cn(inputClass, 'items-center justify-between gap-2 text-left [&>span]:truncate', className)}
      {...(field
        ? {
            id: field.id,
            'aria-describedby': field.describedBy,
            'aria-invalid': field.invalid || undefined,
            'aria-required': field.required || undefined,
          }
        : {})}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="size-4 shrink-0 opacity-60" aria-hidden />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export function SelectContent({
  className,
  children,
  position = 'popper',
  ...props
}: ComponentProps<typeof SelectPrimitive.Content>) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position={position}
        className={cn(
          'relative z-50 max-h-[min(24rem,var(--radix-select-content-available-height))] min-w-[8rem] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          position === 'popper' && 'w-full min-w-[var(--radix-select-trigger-width)] data-[side=bottom]:translate-y-1',
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({ className, children, ...props }: ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      className={cn(
        'relative flex w-full cursor-default select-none items-center rounded-sm py-2 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className,
      )}
      {...props}
    >
      <span className="absolute left-2 flex size-4 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check className="size-4" aria-hidden />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

export interface Option<T extends string> {
  value: T;
  label?: string;
}

export interface SimpleSelectProps<T extends string> {
  value: T | '';
  onValueChange: (value: T) => void;
  options: readonly (T | Option<T>)[];
  placeholder?: string;
  /** Accessible name when the select is not inside a FormField. */
  'aria-label'?: string;
  className?: string;
  disabled?: boolean;
}

/** A select over a fixed list of string options — the most common case in the app. */
export function SimpleSelect<T extends string>({
  value,
  onValueChange,
  options,
  placeholder,
  className,
  disabled,
  ...aria
}: SimpleSelectProps<T>) {
  return (
    <Select value={value} onValueChange={(v) => onValueChange(v as T)} {...(disabled ? { disabled } : {})}>
      <SelectTrigger className={className} {...(aria['aria-label'] ? { 'aria-label': aria['aria-label'] } : {})}>
        <SelectValue {...(placeholder ? { placeholder } : {})} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o;
          return (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label ?? opt.value}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
