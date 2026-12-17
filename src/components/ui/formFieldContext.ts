import { createContext, useContext } from 'react';

export interface FieldContextValue {
  id: string;
  labelId: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
}

export const FieldContext = createContext<FieldContextValue | null>(null);

/** Read by Input, Textarea, Select and Checkbox so they wire themselves to the field's label, hint and error. */
export function useFormField(): FieldContextValue | null {
  return useContext(FieldContext);
}

/** Props a native control needs to join its FormField. Explicit props win. */
export function useFieldProps(props: {
  id?: string | undefined;
  'aria-describedby'?: string | undefined;
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling' | undefined;
  required?: boolean | undefined;
}) {
  const field = useFormField();
  if (!field) return {};
  return {
    id: props.id ?? field.id,
    'aria-describedby': props['aria-describedby'] ?? field.describedBy,
    'aria-invalid': props['aria-invalid'] ?? (field.invalid || undefined),
    'aria-required': field.required || undefined,
  };
}
