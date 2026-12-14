/*
    File: frontend/src/components/ui/FormField.tsx
    Target Object(s): UI module for standardized accessible form inputs, labels, hints, and duplicate-safe submit controls
    Description: Shared form primitives (FormField, TextInputField, SelectField, TextareaField, SubmitButton, useFormSubmit) providing unified border/focus/error styling, htmlFor/id association, aria-invalid, aria-describedby, inline FieldError, and in-flight submission protection.
    Prerequisites: frontend/src/components/ui/FieldError.tsx, theme/tokens.css
*/

import {
  useCallback,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Loader2 } from 'lucide-react';
import { FieldError } from './FieldError';

export const FORM_LABEL_CLS = 'block text-xs font-medium text-[var(--pckal-text-muted)] mb-1.5';

export function getInputClassName({
  invalid = false,
  mono = false,
  className = '',
}: {
  invalid?: boolean;
  mono?: boolean;
  className?: string;
} = {}): string {
  const base =
    'w-full px-3 py-2 text-sm rounded-md border bg-[var(--pckal-surface-1)] text-[var(--pckal-text-primary)] outline-none placeholder:text-[var(--pckal-placeholder)] disabled:opacity-60 disabled:cursor-not-allowed';
  const state = invalid
    ? 'border-[var(--pckal-danger-text)] focus:border-[var(--pckal-danger-text)] focus:ring-2 focus:ring-[var(--pckal-rose-ring)]'
    : 'border-[var(--pckal-border-2)] focus:border-[#9929EA] focus:ring-2 focus:ring-[#9929EA]/25';
  return `${base} ${state} ${mono ? 'font-mono' : ''} ${className}`.trim();
}

export interface FormFieldRenderProps {
  id: string;
  describedBy?: string;
  invalid: boolean;
  inputClassName: string;
}

export interface FormFieldProps {
  id?: string;
  label: ReactNode;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  labelAction?: ReactNode;
  mono?: boolean;
  className?: string;
  children: ReactNode | ((props: FormFieldRenderProps) => ReactNode);
}

export function FormField({
  id,
  label,
  required = false,
  error,
  hint,
  labelAction,
  mono = false,
  className = '',
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const invalid = Boolean(error);

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label htmlFor={fieldId} className="block text-xs font-medium text-[var(--pckal-text-muted)]">
          <span>{label}</span>
          {required && (
            <span className="text-[var(--pckal-danger-text)] ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {labelAction}
      </div>
      {typeof children === 'function'
        ? children({
            id: fieldId,
            describedBy,
            invalid,
            inputClassName: getInputClassName({ invalid, mono }),
          })
        : children}
      {hint && (
        <div id={hintId} className="text-[10px] text-[var(--pckal-text-muted)] mt-1">
          {hint}
        </div>
      )}
      <FieldError id={errorId} error={error} />
    </div>
  );
}

export interface TextInputFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id?: string;
  label: ReactNode;
  error?: string | null;
  hint?: ReactNode;
  labelAction?: ReactNode;
  mono?: boolean;
  containerClassName?: string;
}

export function TextInputField({
  id,
  label,
  required,
  error,
  hint,
  labelAction,
  mono = false,
  containerClassName,
  className = '',
  ...inputProps
}: TextInputFieldProps) {
  return (
    <FormField
      id={id}
      label={label}
      required={required}
      error={error}
      hint={hint}
      labelAction={labelAction}
      mono={mono}
      className={containerClassName}
    >
      {({ id: fieldId, describedBy, invalid }) => (
        <input
          {...inputProps}
          id={fieldId}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={getInputClassName({ invalid, mono, className })}
        />
      )}
    </FormField>
  );
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  id?: string;
  label: ReactNode;
  error?: string | null;
  hint?: ReactNode;
  labelAction?: ReactNode;
  mono?: boolean;
  containerClassName?: string;
  children: ReactNode;
}

export function SelectField({
  id,
  label,
  required,
  error,
  hint,
  labelAction,
  mono = false,
  containerClassName,
  className = '',
  children,
  ...selectProps
}: SelectFieldProps) {
  return (
    <FormField
      id={id}
      label={label}
      required={required}
      error={error}
      hint={hint}
      labelAction={labelAction}
      mono={mono}
      className={containerClassName}
    >
      {({ id: fieldId, describedBy, invalid }) => (
        <select
          {...selectProps}
          id={fieldId}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={getInputClassName({ invalid, mono, className })}
        >
          {children}
        </select>
      )}
    </FormField>
  );
}

export interface TextareaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  id?: string;
  label: ReactNode;
  error?: string | null;
  hint?: ReactNode;
  labelAction?: ReactNode;
  mono?: boolean;
  containerClassName?: string;
}

export function TextareaField({
  id,
  label,
  required,
  error,
  hint,
  labelAction,
  mono = false,
  containerClassName,
  className = '',
  ...textareaProps
}: TextareaFieldProps) {
  return (
    <FormField
      id={id}
      label={label}
      required={required}
      error={error}
      hint={hint}
      labelAction={labelAction}
      mono={mono}
      className={containerClassName}
    >
      {({ id: fieldId, describedBy, invalid }) => (
        <textarea
          {...textareaProps}
          id={fieldId}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={getInputClassName({ invalid, mono, className })}
        />
      )}
    </FormField>
  );
}

export interface SubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  pending?: boolean;
  pendingLabel?: ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'xs' | 'sm' | 'md';
}

const VARIANT_CLASSES: Record<NonNullable<SubmitButtonProps['variant']>, string> = {
  primary: 'bg-[#9929EA] text-white hover:bg-[#8a1fd4] disabled:opacity-50',
  secondary:
    'ring-1 ring-[var(--pckal-border-2)] text-[var(--pckal-text-primary)] bg-[var(--pckal-surface-1)] hover:bg-[var(--pckal-hover)] disabled:opacity-50',
  danger:
    'bg-[var(--pckal-rose-solid)] text-[var(--pckal-rose-button-text)] hover:bg-[var(--pckal-rose-hover)] hover:text-white disabled:opacity-50',
};

const SIZE_CLASSES: Record<NonNullable<SubmitButtonProps['size']>, string> = {
  xs: 'px-4 py-1.5 text-xs',
  sm: 'px-4 py-2 text-sm',
  md: 'px-4 py-2.5 text-sm',
};

export function SubmitButton({
  pending = false,
  pendingLabel,
  variant = 'primary',
  size = 'xs',
  disabled,
  className = '',
  children,
  type = 'submit',
  ...props
}: SubmitButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
    >
      {pending && <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      <span>{pending && pendingLabel ? pendingLabel : children}</span>
    </button>
  );
}

/** Synchronous in-flight guard preventing duplicate form submissions on rapid clicks/Enter. */
export function useFormSubmit() {
  const inFlightRef = useRef(false);
  const [pending, setPending] = useState(false);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (inFlightRef.current) return undefined;
    inFlightRef.current = true;
    setPending(true);
    try {
      return await fn();
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  }, []);

  return { pending, run };
}
