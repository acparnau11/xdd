"use client";

import { useFormState, useFormStatus } from "react-dom";
import { logSleep, logRecovery, type ActionState } from "@/app/(shell)/recovery/actions";
import { NumberField, SelectField, TextArea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} className="w-full sm:w-auto">
      {label}
    </Button>
  );
}

function Feedback({ state }: { state: ActionState }) {
  if (state.error)
    return (
      <p className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok" role="status">
        <CheckCircle2 className="size-4" aria-hidden /> {state.ok}
      </p>
    );
  return null;
}

const today = new Date().toISOString().slice(0, 10);
const QUALITY = [1, 2, 3, 4, 5];
const SCALES = [1, 2, 3, 4, 5];

export function SleepForm() {
  const [state, action] = useFormState<ActionState, FormData>(logSleep, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="sleep_date" value={today} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Horas de sueño" name="duration_hours" step="0.25" inputMode="decimal" placeholder="7.5" />
        <SelectField label="Calidad (1-5)" name="quality">
          <option value="">—</option>
          {QUALITY.map((q) => (
            <option key={q} value={q}>
              {q}
            </option>
          ))}
        </SelectField>
      </div>
      <TextArea label="Nota (opcional)" name="note" rows={2} />
      <Feedback state={state} />
      <div className="flex justify-end">
        <Submit label="Registrar sueño" />
      </div>
    </form>
  );
}

function ScaleSelect({ label, name }: { label: string; name: string }) {
  return (
    <SelectField label={label} name={name}>
      <option value="">—</option>
      {SCALES.map((v) => (
        <option key={v} value={v}>
          {v}
        </option>
      ))}
    </SelectField>
  );
}

export function RecoveryForm() {
  const [state, action] = useFormState<ActionState, FormData>(logRecovery, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="recovery_date" value={today} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <NumberField label="FC reposo (lpm)" name="resting_hr" inputMode="numeric" />
        <NumberField label="HRV (ms)" name="hrv_ms" step="0.1" inputMode="decimal" />
        <ScaleSelect label="Fatiga (1=baja, 5=alta)" name="fatigue" />
        <ScaleSelect label="Estrés (1=bajo, 5=alto)" name="stress" />
        <ScaleSelect label="Agujetas (1=bajas, 5=altas)" name="soreness" />
        <ScaleSelect label="Motivación (1-5)" name="motivation" />
        <ScaleSelect label="Recuperación percibida (1-5)" name="perceived_recovery" />
        <ScaleSelect label="Rendimiento percibido (1-5)" name="performance" />
      </div>
      <TextArea label="Nota (opcional)" name="note" rows={2} />
      <Feedback state={state} />
      <div className="flex justify-end">
        <Submit label="Registrar recuperación" />
      </div>
    </form>
  );
}