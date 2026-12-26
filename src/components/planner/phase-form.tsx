"use client";

import { useFormState, useFormStatus } from "react-dom";
import { upsertPhase, deletePhase, type ActionState } from "@/app/(shell)/planner/actions";
import { TextField, NumberField, TextArea, SelectField } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Trash2 } from "lucide-react";

const PHASE_TYPES = [
  { value: "bulking", label: "Ganancia muscular (volumen)" },
  { value: "cutting", label: "Definición" },
  { value: "maintenance", label: "Mantenimiento" },
  { value: "comp_prep", label: "Preparación competitiva" },
  { value: "deload", label: "Descarga" },
  { value: "other", label: "Otro" },
];

export interface PhaseInitial {
  id?: string;
  name?: string;
  phase_type?: string;
  start_date?: string;
  end_date?: string;
  target_weight_kg?: number | null;
  target_kcal?: number | null;
  target_protein_g?: number | null;
  target_carbs_g?: number | null;
  target_fat_g?: number | null;
  note?: string | null;
}

function Submit({ label, variant = "primary" }: { label: string; variant?: "primary" | "danger" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} loading={pending}>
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

export function PhaseForm({ initial }: { initial?: PhaseInitial }) {
  const [state, action] = useFormState<ActionState, FormData>(upsertPhase, {});
  const isEdit = !!initial?.id;

  return (
    <form action={action} className="flex flex-col gap-3">
      {isEdit && <input type="hidden" name="id" value={initial!.id} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <TextField label="Nombre de la fase" name="name" required defaultValue={initial?.name ?? ""} placeholder="Volumen enero-marzo" className="col-span-2 sm:col-span-1" />
        <SelectField label="Tipo" name="phase_type" required defaultValue={initial?.phase_type ?? "bulking"}>
          {PHASE_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </SelectField>
        <TextField label="Inicio" name="start_date" type="date" required defaultValue={initial?.start_date ?? ""} />
        <TextField label="Fin (opcional)" name="end_date" type="date" defaultValue={initial?.end_date ?? ""} />
        <TextField label="Peso orientativo (kg)" name="target_weight_kg" type="number" step="0.1" defaultValue={initial?.target_weight_kg ?? ""} hint="Orientativo, no objetivo rígido" />
        <NumberField label="Kcal objetivo" name="target_kcal" defaultValue={initial?.target_kcal ?? ""} />
        <NumberField label="Proteína (g)" name="target_protein_g" defaultValue={initial?.target_protein_g ?? ""} />
        <NumberField label="Carbs (g)" name="target_carbs_g" defaultValue={initial?.target_carbs_g ?? ""} />
        <NumberField label="Grasa (g)" name="target_fat_g" defaultValue={initial?.target_fat_g ?? ""} />
      </div>
      <TextArea label="Notas" name="note" rows={2} defaultValue={initial?.note ?? ""} />
      <Feedback state={state} />
      <div className="flex justify-end">
        <Submit label={isEdit ? "Guardar cambios" : "Crear fase"} />
      </div>
    </form>
  );
}

export function DeletePhaseButton({ id, name }: { id: string; name: string }) {
  const [state, action] = useFormState<ActionState, FormData>(deletePhase, {});
  return (
    <form action={action} onSubmit={(e) => {
      if (!confirm(`¿Eliminar la fase "${name}"?`)) e.preventDefault();
    }}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        aria-label={`Eliminar fase ${name}`}
        className="text-dim transition-colors hover:text-bad"
        title="Eliminar fase"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
      {state.error && <p className="text-[10px] text-bad">{state.error}</p>}
    </form>
  );
}