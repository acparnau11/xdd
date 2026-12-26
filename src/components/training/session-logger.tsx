"use client";

import { useMemo, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { startSession, addSet, deleteSet, finishSession, type ActionState } from "@/app/(shell)/training/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Play, Square, Trash2, Search, Dumbbell, Plus } from "lucide-react";

export interface ExerciseLite {
  id: string;
  name: string;
  primary_muscle: string;
  equipment: string | null;
}

export interface LoggedSet {
  id: string;
  exercise_id: string;
  exercise_name: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  rir: number | null;
  is_warmup: boolean;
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

/** Selector de ejercicio con búsqueda (patrón datalist-friendly). */
function ExercisePicker({
  exercises,
  value,
  onChange,
}: {
  exercises: ExerciseLite[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const selected = exercises.find((e) => e.id === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return exercises.slice(0, 10);
    return exercises
      .filter((e) => e.name.toLowerCase().includes(q) || e.primary_muscle.includes(q))
      .slice(0, 10);
  }, [exercises, query]);

  return (
    <div className="relative">
      {selected ? (
        <button
          type="button"
          onClick={() => {
            onChange(null);
            setQuery("");
          }}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-gold/40 bg-gold/10 px-3 py-2.5 text-left text-sm"
          title="Cambiar ejercicio"
        >
          <span className="truncate font-medium">
            {selected.name}{" "}
            <span className="text-xs text-ash">· {selected.primary_muscle}</span>
          </span>
          <span className="text-[10px] text-dim">cambiar</span>
        </button>
      ) : (
        <>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dim" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar ejercicio…"
            className="h-11 w-full rounded-lg border border-edge bg-carbon pr-3 pl-9 text-sm text-bone placeholder:text-dim focus:border-gold-dim focus:outline-none"
            aria-label="Buscar ejercicio"
          />
          {query.trim() !== "" && (
            <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-edge bg-graphite shadow-xl">
              {filtered.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(e.id);
                      setQuery("");
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-steel/60"
                  >
                    <span className="truncate">{e.name}</span>
                    <span className="shrink-0 text-[10px] text-dim">{e.primary_muscle}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** Logger de la sesión activa: registro rápido de series. */
export function SessionLogger({
  sessionId,
  sets,
  exercises,
}: {
  sessionId: string | null;
  sets: LoggedSet[];
  exercises: ExerciseLite[];
}) {
  const [addState, addAction] = useFormState<ActionState, FormData>(addSet, {});
  const [delState, delAction] = useFormState<ActionState, FormData>(deleteSet, {});
  const [finishState, finishAction] = useFormState<ActionState, FormData>(finishSession, {});
  const [startState, startAction] = useFormState<ActionState, FormData>(startSession, {});
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");

  // Número de serie sugerido para el ejercicio seleccionado
  const nextSetNumber = useMemo(() => {
    if (!selectedExercise) return 1;
    const count = sets.filter((s) => s.exercise_id === selectedExercise && !s.is_warmup).length;
    return count + 1;
  }, [sets, selectedExercise]);

  if (!sessionId) {
    return (
      <form action={startAction} className="flex flex-col gap-3">
        <input type="hidden" name="note" value="" />
        <SubmitButton label="Iniciar sesión de entrenamiento" icon={<Play className="size-4" aria-hidden />} />
        <Feedback state={startState} />
      </form>
    );
  }

  // Agrupar series por ejercicio respetando el orden de registro
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; sets: LoggedSet[] }>();
    for (const s of sets) {
      const g = map.get(s.exercise_id) ?? { name: s.exercise_name, sets: [] };
      g.sets.push(s);
      map.set(s.exercise_id, g);
    }
    return [...map.entries()];
  }, [sets]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Badge tone="gold">
          <Dumbbell className="size-3" aria-hidden /> Sesión en curso · {sets.length} series
        </Badge>
        <form action={finishAction}>
          <input type="hidden" name="session_id" value={sessionId} />
          <SubmitButton label="Finalizar" icon={<Square className="size-3.5" aria-hidden />} variant="danger" size="sm" />
        </form>
      </div>

      {/* Registro rápido de series */}
      <form action={addAction} className="flex flex-col gap-3 rounded-lg border border-edge bg-carbon/60 p-3">
        <input type="hidden" name="session_id" value={sessionId} />
        <input type="hidden" name="exercise_id" value={selectedExercise ?? ""} />
        <input type="hidden" name="set_number" value={nextSetNumber} />
        <ExercisePicker exercises={exercises} value={selectedExercise} onChange={setSelectedExercise} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <QuickNum label="Peso (kg)" value={weight} onChange={setWeight} />
          <QuickNum label="Reps" value={reps} onChange={setReps} />
          <label className="flex items-center gap-2 self-end rounded-lg border border-edge bg-carbon px-3 py-2.5 text-xs text-ash">
            <input type="checkbox" name="is_warmup" value="on" className="accent-gold" />
            Calentamiento
          </label>
          <SubmitButton label={`Serie ${nextSetNumber}`} icon={<Plus className="size-4" aria-hidden />} disabled={!selectedExercise} />
        </div>
        <Feedback state={addState.error ? addState : delState.error ? delState : {}} />
      </form>

      {/* Series registradas agrupadas por ejercicio */}
      {groups.length === 0 ? (
        <p className="text-xs text-dim">Aún no hay series. Selecciona un ejercicio y registra.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {groups.map(([exId, g]) => (
            <div key={exId} className="rounded-lg border border-edge bg-carbon/60 p-3">
              <p className="mb-2 text-sm font-medium">{g.name}</p>
              <ul className="flex flex-col gap-1">
                {g.sets.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 text-sm">
                    <span className="tabular w-8 text-[11px] text-dim">#{s.set_number}</span>
                    <span className="tabular flex-1">
                      {s.weight_kg !== null ? `${s.weight_kg} kg` : "—"} × {s.reps ?? "—"}
                      {s.rir !== null && <span className="ml-2 text-[11px] text-ash">RIR {s.rir}</span>}
                      {s.is_warmup && <Badge className="ml-2">W</Badge>}
                    </span>
                    <form action={delAction}>
                      <input type="hidden" name="set_id" value={s.id} />
                      <button
                        type="submit"
                        aria-label={`Eliminar serie ${s.set_number} de ${g.name}`}
                        className="text-dim transition-colors hover:text-bad"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {(finishState.ok || finishState.error) && <Feedback state={finishState} />}
    </div>
  );
}

function QuickNum({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-medium tracking-wide text-ash uppercase">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode="decimal"
        type="number"
        step="0.01"
        className="h-11 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone focus:border-gold-dim focus:outline-none"
      />
    </label>
  );
}

function SubmitButton({
  label,
  icon,
  variant = "primary",
  size = "md",
  disabled,
}: {
  label: string;
  icon?: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} loading={pending} disabled={disabled} className="w-full sm:w-auto">
      {icon} {label}
    </Button>
  );
}

