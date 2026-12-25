"use client";

import { useFormState, useFormStatus } from "react-dom";
import { logWeight, logMeasurement, type ActionState } from "@/app/(shell)/physique/actions";
import { TextField } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending}>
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

export function WeightForm() {
  const [state, action] = useFormState<ActionState, FormData>(logWeight, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Fecha" name="logged_at" type="date" defaultValue={today} />
        <TextField
          label="Peso (kg)"
          name="weight_kg"
          type="number"
          step="0.01"
          inputMode="decimal"
          placeholder="80.00"
          required
        />
      </div>
      <TextField label="Nota (opcional)" name="note" placeholder="estado, hinchazón…" />
      <Feedback state={state} />
      <div className="flex justify-end">
        <Submit label="Registrar peso" />
      </div>
    </form>
  );
}

const MEASUREMENT_FIELDS: { name: string; label: string }[] = [
  { name: "waist_cm", label: "Cintura (cm)" },
  { name: "waist_fasted_cm", label: "Cintura en vacío (cm)" },
  { name: "chest_cm", label: "Pecho (cm)" },
  { name: "shoulders_cm", label: "Hombros (cm)" },
  { name: "arm_left_cm", label: "Brazo izq. (cm)" },
  { name: "arm_right_cm", label: "Brazo der. (cm)" },
  { name: "forearm_left_cm", label: "Antebrazo izq. (cm)" },
  { name: "forearm_right_cm", label: "Antebrazo der. (cm)" },
  { name: "thigh_left_cm", label: "Muslo izq. (cm)" },
  { name: "thigh_right_cm", label: "Muslo der. (cm)" },
  { name: "calf_left_cm", label: "Gemelo izq. (cm)" },
  { name: "calf_right_cm", label: "Gemelo der. (cm)" },
  { name: "neck_cm", label: "Cuello (cm)" },
];

export function MeasurementsForm() {
  const [state, action] = useFormState<ActionState, FormData>(logMeasurement, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <TextField label="Fecha" name="measured_at" type="date" defaultValue={today} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {MEASUREMENT_FIELDS.map((f) => (
          <TextField
            key={f.name}
            label={f.label}
            name={f.name}
            type="number"
            step="0.1"
            inputMode="decimal"
            placeholder="—"
          />
        ))}
      </div>
      <TextField label="Nota (opcional)" name="note" />
      <Feedback state={state} />
      <div className="flex justify-end">
        <Submit label="Registrar perímetros" />
      </div>
    </form>
  );
}