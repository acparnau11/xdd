"use client";

import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { startSession } from "@/app/(shell)/training/actions";
import {
  upsertRoutine,
  deleteRoutine,
  addRoutineExercise,
  deleteRoutineExercise,
  type ActionState,
} from "@/app/(shell)/training/routine-actions";
import { ExercisePicker, type ExerciseLite } from "./exercise-picker";
import { groupByDay, formatTargets } from "@/lib/training/routine";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TextField, SelectField, TextArea } from "@/components/ui/input";
import { CheckCircle2, Play, Trash2 } from "lucide-react";

export interface RoutineExerciseRow {
  id: string;
  exercise_id: string;
  exercise_name: string;
  primary_muscle: string;
  day_name: string | null;
  day_order: number | null;
  order_index: number;
  target_sets: number | null;
  target_reps: string | null;
  target_rir: number | null;
}

export interface RoutineRow {
  id: string;
  name: string;
  split_type: string | null;
  phase_id: string | null;
  phase_name: string | null;
  note: string | null;
  exercises: RoutineExerciseRow[];
}

export interface PhaseOption {
  id: string;
  name: string;
}

const SPLIT_LABELS: Record<string, string> = {
  ppl: "Push/Pull/Legs",
  arnold: "Arnold",
  upper_lower: "Upper/Lower",
  full_body: "Full body",
  custom: "Personalizada",
};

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

function SubmitButton({
  label,
  variant = "primary",
  size = "md",
  icon,
  className,
}: {
  label: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: React.ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} loading={pending} className={className}>
      {icon} {label}
    </Button>
  );
}

/** Formulario de rutina: crea (sin initial) o edita (con initial). */
function RoutineForm({ initial, phases }: { initial?: RoutineRow; phases: PhaseOption[] }) {
  const [state, action] = useFormState<ActionState, FormData>(upsertRoutine, {});
  const isEdit = !!initial;

  return (
    <form action={action} className="flex flex-col gap-3">
      {isEdit && <input type="hidden" name="id" value={initial!.id} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <TextField
          label="Nombre de la rutina"
          name="name"
          required
          defaultValue={initial?.name ?? ""}
          placeholder="PPLhipertrofia"
          className="sm:col-span-2"
        />
        <SelectField label="Split" name="split_type" defaultValue={initial?.split_type ?? "custom"}>
          {Object.entries(SPLIT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Fase / bloque (opcional)"
          name="phase_id"
          defaultValue={initial?.phase_id ?? ""}
          hint="Vincula la rutina a una fase del planificador"
          className="sm:col-span-2"
        >
          <option value="">Sin fase</option>
          {phases.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <TextArea label="Notas" name="note" rows={2} defaultValue={initial?.note ?? ""} className="sm:col-span-3" />
      </div>
      <Feedback state={state} />
      <div className="flex justify-end">
        <SubmitButton label={isEdit ? "Guardar cambios" : "Crear rutina"} size={isEdit ? "sm" : "md"} />
      </div>
    </form>
  );
}

/** Añadir ejercicio a una rutina: selector con búsqueda + objetivos. */
function AddExerciseForm({ routineId, exercises }: { routineId: string; exercises: ExerciseLite[] }) {
  const [state, action] = useFormState<ActionState, FormData>(addRoutineExercise, {});
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="routine_id" value={routineId} />
      <input type="hidden" name="exercise_id" value={selected ?? ""} />
      <ExercisePicker exercises={exercises} value={selected} onChange={setSelected} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TextField label="Día" name="day_name" placeholder="Push A" />
        <TextField label="Series" name="target_sets" type="number" min={1} max={50} inputMode="numeric" />
        <TextField label="Reps" name="target_reps" placeholder="8-12" />
        <TextField label="RIR" name="target_rir" type="number" min={0} max={10} inputMode="numeric" />
      </div>
      <Feedback state={state} />
      <div className="flex justify-end">
        <SubmitButton label="Añadir ejercicio" variant="secondary" size="sm" />
      </div>
    </form>
  );
}

function RoutineCard({
  routine,
  phases,
  exerciseLites,
}: {
  routine: RoutineRow;
  phases: PhaseOption[];
  exerciseLites: ExerciseLite[];
}) {
  const [startState, startAction] = useFormState<ActionState, FormData>(startSession, {});
  const [delExerciseState, delExerciseAction] = useFormState<ActionState, FormData>(deleteRoutineExercise, {});
  const [delState, delAction] = useFormState<ActionState, FormData>(deleteRoutine, {});

  const groups = groupByDay(routine.exercises);
  const dayCount = groups.filter((g) => g.day).length;

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {routine.name}
            {routine.split_type && (
              <Badge tone="accent">{SPLIT_LABELS[routine.split_type] ?? routine.split_type}</Badge>
            )}
            {routine.phase_name && <Badge tone="info">{routine.phase_name}</Badge>}
          </span>
        }
        subtitle={
          routine.exercises.length === 0
            ? "Sin ejercicios todavía"
            : `${routine.exercises.length} ejercicios${dayCount > 0 ? ` · ${dayCount} días` : ""}${routine.note ? ` · ${routine.note}` : ""}`
        }
        action={
          <form
            action={delAction}
            onSubmit={(e) => {
              if (!confirm(`¿Eliminar la rutina "${routine.name}" y sus ${routine.exercises.length} ejercicios?`)) {
                e.preventDefault();
              }
            }}
          >
            <input type="hidden" name="id" value={routine.id} />
            <button
              type="submit"
              aria-label={`Eliminar rutina ${routine.name}`}
              title="Eliminar rutina"
              className="text-dim transition-colors hover:text-bad"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </form>
        }
      />
      <CardBody className="flex flex-col gap-3">
        {groups.length === 0 ? (
          <p className="text-xs text-dim">Añade ejercicios con el formulario de abajo.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {groups.map((g) => (
              <div key={g.day || "__sin_dia"}>
                {g.day && (
                  <p className="mb-1 text-[10px] font-semibold tracking-wider text-dim uppercase">{g.day}</p>
                )}
                <ul className="flex flex-col gap-1">
                  {g.items.map((e) => (
                    <li
                      key={e.id}
                      className="flex items-center gap-2 rounded-lg border border-edge bg-carbon/60 px-3 py-1.5"
                    >
                      <span className="min-w-0 flex-1 truncate text-sm">{e.exercise_name}</span>
                      {e.primary_muscle && <Badge>{e.primary_muscle}</Badge>}
                      <span className="tabular shrink-0 text-xs text-dim">
                        {formatTargets(e) || "—"}
                      </span>
                      <form action={delExerciseAction}>
                        <input type="hidden" name="id" value={e.id} />
                        <button
                          type="submit"
                          aria-label={`Eliminar ${e.exercise_name} de la rutina`}
                          title="Quitar de la rutina"
                          className="text-dim transition-colors hover:text-bad"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <form action={startAction} className="flex items-center gap-2">
            <input type="hidden" name="routine_id" value={routine.id} />
            <SubmitButton
              label="Iniciar sesión"
              size="sm"
              icon={<Play className="size-3.5" aria-hidden />}
            />
          </form>
          <details className="min-w-0 flex-1">
            <summary className="cursor-pointer text-xs text-accent underline underline-offset-4">
              Añadir ejercicio
            </summary>
            <div className="mt-3">
              <AddExerciseForm routineId={routine.id} exercises={exerciseLites} />
            </div>
          </details>
          <details>
            <summary className="cursor-pointer text-xs text-accent underline underline-offset-4">
              Editar rutina
            </summary>
            <div className="mt-3">
              <RoutineForm initial={routine} phases={phases} />
            </div>
          </details>
        </div>
        {(startState.ok || startState.error) && <Feedback state={startState} />}
        {delExerciseState.error && <Feedback state={delExerciseState} />}
        {delState.error && <Feedback state={delState} />}
      </CardBody>
    </Card>
  );
}

/** Constructor de rutinas: lista + nueva rutina. */
export function RoutineBuilder({
  routines,
  phases,
  exerciseLites,
}: {
  routines: RoutineRow[];
  phases: PhaseOption[];
  exerciseLites: ExerciseLite[];
}) {
  return (
    <div className="flex flex-col gap-4">
      {routines.map((r) => (
        <RoutineCard key={r.id} routine={r} phases={phases} exerciseLites={exerciseLites} />
      ))}
      <Card>
        <CardHeader
          title="Nueva rutina"
          subtitle="Plantilla reutilizable: split, ejercicios con objetivos y fase/bloque del planificador."
        />
        <CardBody>
          <RoutineForm phases={phases} />
        </CardBody>
      </Card>
    </div>
  );
}