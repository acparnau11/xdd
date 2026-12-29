"use client";

import { useFormState, useFormStatus } from "react-dom";
import type { ReactNode } from "react";
import { createReminder, toggleReminder, deleteReminder, type ActionState } from "@/app/(shell)/reminders/actions";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/input";
import { KIND_LABELS, REMINDER_KINDS, DAY_LABELS } from "@/lib/reminders/schedule";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";

function Submit({ label }: { label: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} className="w-full sm:w-auto">
      {label}
    </Button>
  );
}

/**
 * Formulario de creación de recordatorio: tipo, días de la semana,
 * horarios (HH:MM) y cadencia opcional en días.
 */
export function CreateReminderForm() {
  const [state, action] = useFormState<ActionState, FormData>(createReminder, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField label="Tipo" name="kind" defaultValue="weight">
          {REMINDER_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </SelectField>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium tracking-wide text-ash uppercase">
            Cadencia (cada N días; vacío = por días de semana)
          </span>
          <input
            type="number"
            name="interval_days"
            min={2}
            max={365}
            placeholder="Ej.: 2"
            className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone placeholder:text-dim focus:border-accent-dim focus:outline-none"
          />
        </label>
      </div>

      <fieldset>
        <legend className="text-xs font-medium tracking-wide text-ash uppercase">
          Días de la semana (sin marcar = todos)
        </legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {DAY_LABELS.map((label, i) => (
            <label
              key={label}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-edge bg-carbon px-2.5 py-1.5 text-xs text-ash transition-colors hover:border-accent-dim has-checked:border-accent-dim has-checked:text-accent"
            >
              <input type="checkbox" name="days" value={i} className="accent-accent" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium tracking-wide text-ash uppercase">
          Horarios (HH:MM, separados por comas; opcional)
        </span>
        <input
          type="text"
          name="times"
          placeholder="Ej.: 08:00, 20:00"
          className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone placeholder:text-dim focus:border-accent-dim focus:outline-none"
        />
      </label>

      {state.error && (
        <p className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok" role="status">
          <CheckCircle2 className="size-4" aria-hidden /> {state.ok}
        </p>
      )}
      <div className="flex justify-end">
        <Submit label={<span className="flex items-center gap-1.5"><Plus className="size-4" aria-hidden /> Crear recordatorio</span> as unknown as string} />
      </div>
    </form>
  );
}

/** Botones de activar/pausar y eliminar de un recordatorio existente. */
export function ReminderActions({ id, enabled }: { id: string; enabled: boolean }) {
  const [, toggleAction] = useFormState<ActionState, FormData>(toggleReminder, {});
  const [, deleteAction] = useFormState<ActionState, FormData>(deleteReminder, {});

  return (
    <div className="flex items-center gap-2">
      <form action={toggleAction}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="enabled" value={enabled ? "false" : "true"} />
        <SubmitButton label={enabled ? "Pausar" : "Activar"} />
      </form>
      <form action={deleteAction}>
        <input type="hidden" name="id" value={id} />
        <SubmitDangerButton />
      </form>
    </div>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" size="sm" loading={pending}>
      {label}
    </Button>
  );
}

function SubmitDangerButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" size="sm" loading={pending}>
      <Trash2 className="size-3.5" aria-hidden /> Eliminar
    </Button>
  );
}