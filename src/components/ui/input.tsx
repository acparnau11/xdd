"use client";

import { cn } from "@/lib/cn";
import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { useId } from "react";

const baseField =
  "w-full rounded-lg border border-edge bg-carbon px-3 text-sm text-bone placeholder:text-dim " +
  "transition-colors focus:border-gold-dim focus:outline-none disabled:opacity-50";

interface FieldWrap {
  label?: string;
  error?: string;
  hint?: string;
  className?: string;
}

export function TextField({
  label,
  error,
  hint,
  className,
  id,
  ...props
}: FieldWrap & InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={fieldId} className="text-xs font-medium tracking-wide text-ash uppercase">
          {label}
        </label>
      )}
      <input
        id={fieldId}
        className={cn(baseField, "h-10", error && "border-bad")}
        aria-invalid={!!error}
        {...props}
      />
      {error ? (
        <p className="text-xs text-bad" role="alert">{error}</p>
      ) : hint ? (
        <p className="text-xs text-dim">{hint}</p>
      ) : null}
    </div>
  );
}

export function NumberField({
  label,
  error,
  hint,
  className,
  id,
  ...props
}: FieldWrap & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <TextField
      label={label}
      error={error}
      hint={hint}
      className={className}
      id={id}
      type="number"
      inputMode="decimal"
      {...props}
    />
  );
}

export function SelectField({
  label,
  error,
  hint,
  className,
  id,
  children,
  ...props
}: FieldWrap & SelectHTMLAttributes<HTMLSelectElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={fieldId} className="text-xs font-medium tracking-wide text-ash uppercase">
          {label}
        </label>
      )}
      <select
        id={fieldId}
        className={cn(baseField, "h-10 appearance-none", error && "border-bad")}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-bad" role="alert">{error}</p>}
      {!error && hint && <p className="text-xs text-dim">{hint}</p>}
    </div>
  );
}

export function TextArea({
  label,
  error,
  hint,
  className,
  id,
  ...props
}: FieldWrap & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={fieldId} className="text-xs font-medium tracking-wide text-ash uppercase">
          {label}
        </label>
      )}
      <textarea
        id={fieldId}
        className={cn(baseField, "min-h-24 py-2", error && "border-bad")}
        {...props}
      />
      {error && <p className="text-xs text-bad" role="alert">{error}</p>}
      {!error && hint && <p className="text-xs text-dim">{hint}</p>}
    </div>
  );
}