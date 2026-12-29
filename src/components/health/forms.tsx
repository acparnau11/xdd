"use client";

import { useFormState, useFormStatus } from "react-dom";
import { addLabResult, addBloodPressure, type ActionState } from "@/app/(shell)/health/actions";
import { TextField, NumberField, TextArea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2 } from "lucide-react";

const CATEGORIES = [
  "Hemograma",
  "Función renal",
  "Función hepática",
  "Perfil lipídico",
  "Glucosa",
  "Marcadores endocrinos",
  "Electrolitos",
  "Otros",
];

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

export function LabResultForm() {
  const [state, action] = useFormState<ActionState, FormData>(addLabResult, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <TextField label="Fecha" name="tested_at" type="date" defaultValue={today} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="lab-category" className="text-xs font-medium tracking-wide text-ash uppercase">
            Categoría
          </label>
          <input
            id="lab-category"
            name="category"
            list="lab-categories"
            required
            className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone focus:border-accent-dim focus:outline-none"
            placeholder="Hemograma…"
          />
          <datalist id="lab-categories">
            {CATEGORIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <TextField label="Parámetro" name="parameter" required placeholder="Colesterol total…" />
        <NumberField label="Resultado" name="value" step="0.0001" inputMode="decimal" required />
        <TextField label="Unidad" name="unit" placeholder="mg/dL…" />
        <TextField label="Laboratorio" name="lab" placeholder="Nombre del laboratorio" />
        <NumberField label="Ref. mínimo" name="ref_low" step="0.0001" inputMode="decimal" />
        <NumberField label="Ref. máximo" name="ref_high" step="0.0001" inputMode="decimal" />
      </div>
      <TextArea label="Observaciones" name="note" rows={2} />
      <Feedback state={state} />
      <div className="flex justify-end">
        <Submit label="Registrar analítica" />
      </div>
    </form>
  );
}

export function BloodPressureForm() {
  const [state, action] = useFormState<ActionState, FormData>(addBloodPressure, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-3">
        <NumberField label="Sistólica (mmHg)" name="systolic" inputMode="numeric" required />
        <NumberField label="Diastólica (mmHg)" name="diastolic" inputMode="numeric" required />
        <NumberField label="FC (lpm)" name="heart_rate" inputMode="numeric" />
      </div>
      <TextArea label="Nota (opcional)" name="note" rows={1} />
      <Feedback state={state} />
      <div className="flex justify-end">
        <Submit label="Registrar PA" />
      </div>
    </form>
  );
}

export function CategoryBadge({ category }: { category: string }) {
  return <Badge>{category}</Badge>;
}