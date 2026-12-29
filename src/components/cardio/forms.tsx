"use client";

import { useFormState, useFormStatus } from "react-dom";
import { logCardio, type ActionState } from "@/app/(shell)/cardio/actions";
import { NumberField, TextArea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2 } from "lucide-react";

const ACTIVITIES = ["Cinta", "Bicicleta", "Elíptica", "Escaleras", "Caminar", "Correr", "Remo", "Natación"];

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} className="w-full sm:w-auto">
      {label}
    </Button>
  );
}

export function CardioForm() {
  const [state, action] = useFormState<ActionState, FormData>(logCardio, {});
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="cardio_date" value={today} />
      <input type="hidden" name="is_estimate" value="true" />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium tracking-wide text-ash uppercase" htmlFor="activity-input">
            Actividad
          </label>
          <input
            id="activity-input"
            name="activity"
            list="cardio-activities"
            required
            className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone focus:border-accent-dim focus:outline-none"
            placeholder="Cinta, correr…"
          />
          <datalist id="cardio-activities">
            {ACTIVITIES.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </div>
        <NumberField label="Duración (min)" name="duration_min" step="0.1" inputMode="decimal" />
        <NumberField label="Distancia (km)" name="distance_km" step="0.01" inputMode="decimal" />
        <NumberField label="FC media (lpm)" name="avg_hr" inputMode="numeric" />
        <NumberField
          label="Kcal estimadas"
          name="estimated_kcal"
          step="0.1"
          inputMode="decimal"
          hint="De máquina/dispositivo: estimación, no medición"
        />
      </div>
      <TextArea label="Nota (opcional)" name="note" rows={2} />
      {state.error && (
        <p className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok" role="status">
          <CheckCircle2 className="size-4" aria-hidden /> {state.ok}{" "}
          <Badge tone="info">kcal = estimación</Badge>
        </p>
      )}
      <div className="flex justify-end">
        <Submit label="Registrar cardio" />
      </div>
    </form>
  );
}