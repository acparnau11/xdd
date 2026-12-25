"use client";

import { useFormState, useFormStatus } from "react-dom";
import { updateProfile, type ActionState } from "@/app/(shell)/settings/actions";
import { TextField, SelectField } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

interface ProfileFormProps {
  profile: {
    display_name?: string | null;
    sex?: string | null;
    birth_date?: string | null;
    height_cm?: number | null;
    current_weight_kg?: number | null;
    target_weight_kg?: number | null;
    body_fat_pct?: number | null;
    training_years?: number | null;
    training_days_per_week?: number | null;
    activity_level?: string | null;
  } | null;
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} size="lg">
      Guardar perfil
    </Button>
  );
}

export function ProfileForm({ profile }: ProfileFormProps) {
  const [state, formAction] = useFormState<ActionState, FormData>(
    updateProfile,
    {},
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Nombre" name="display_name" defaultValue={profile?.display_name ?? ""} />
        <SelectField label="Sexo" name="sex" defaultValue={profile?.sex ?? ""}>
          <option value="">— selecciona —</option>
          <option value="male">Hombre</option>
          <option value="female">Mujer</option>
          <option value="other">Otro</option>
        </SelectField>
        <TextField
          label="Fecha de nacimiento"
          name="birth_date"
          type="date"
          defaultValue={profile?.birth_date ?? ""}
          hint="Necesaria para calcular la edad en Mifflin-St Jeor"
        />
        <TextField
          label="Altura (cm)"
          name="height_cm"
          type="number"
          step="0.1"
          defaultValue={profile?.height_cm ?? ""}
        />
        <TextField
          label="Peso actual (kg)"
          name="current_weight_kg"
          type="number"
          step="0.01"
          defaultValue={profile?.current_weight_kg ?? ""}
        />
        <TextField
          label="Peso objetivo (kg)"
          name="target_weight_kg"
          type="number"
          step="0.01"
          defaultValue={profile?.target_weight_kg ?? ""}
        />
        <TextField
          label="% grasa corporal (autorreportado)"
          name="body_fat_pct"
          type="number"
          step="0.1"
          defaultValue={profile?.body_fat_pct ?? ""}
          hint="Opcional. Mejora el TMB con Katch-McArdle. Nunca se infiere de fotos."
        />
        <TextField
          label="Años entrenando"
          name="training_years"
          type="number"
          step="0.5"
          defaultValue={profile?.training_years ?? ""}
        />
        <TextField
          label="Días de entreno/semana"
          name="training_days_per_week"
          type="number"
          defaultValue={profile?.training_days_per_week ?? ""}
        />
        <SelectField label="Nivel de actividad" name="activity_level" defaultValue={profile?.activity_level ?? ""}>
          <option value="">— selecciona —</option>
          <option value="sedentary">Sedentario (sin ejercicio)</option>
          <option value="light">Light (1-3 días/semana)</option>
          <option value="moderate">Moderate (3-5 días/semana)</option>
          <option value="active">Active (6-7 días/semana)</option>
          <option value="very_active">Very active (trabajo físico + entreno duro)</option>
        </SelectField>
      </div>

      {state.error && (
        <p className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok" role="status">
          <CheckCircle2 className="size-4" aria-hidden /> Perfil guardado.
        </p>
      )}

      <div className="flex justify-end">
        <SubmitButton />
      </div>
    </form>
  );
}