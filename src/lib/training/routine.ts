/**
 * Núcleo puro del constructor de rutinas: agrupación por día,
 * orden automático y snapshot de la rutina al iniciar sesión.
 * Sin BD ni React — testeable (filosofía del proyecto: núcleo probado).
 */

export interface DayGroupInput {
  day_name: string | null;
  day_order: number | null;
  order_index: number;
}

export interface DayGroup<T> {
  /** Nombre del día ('' cuando el ejercicio no lleva día asignado) */
  day: string;
  day_order: number | null;
  items: T[];
}

/**
 * Agrupa ejercicios por día_name. Los grupos se ordenan por day_order
 * (los sin day_order van al final, conservando el orden de aparición) y
 * los ejercicios dentro de cada grupo por order_index.
 */
export function groupByDay<T extends DayGroupInput>(rows: T[]): DayGroup<T>[] {
  const groups = new Map<string, DayGroup<T>>();
  for (const r of rows) {
    const key = (r.day_name ?? "").trim();
    const existing = groups.get(key);
    if (existing) {
      if (existing.day_order == null && r.day_order != null) existing.day_order = r.day_order;
      existing.items.push(r);
    } else {
      groups.set(key, { day: key, day_order: r.day_order ?? null, items: [r] });
    }
  }
  const list = [...groups.values()];
  for (const g of list) g.items.sort((a, b) => a.order_index - b.order_index);
  list.sort((a, b) => (a.day_order ?? Number.MAX_SAFE_INTEGER) - (b.day_order ?? Number.MAX_SAFE_INTEGER));
  return list;
}

/**
 * day_order para un ejercicio nuevo: reutiliza el del día si ya existe
 * (comparación tolerante: trim + sin mayúsculas) o asigna el siguiente
 * ordinal (1-based). Día vacío/null → null.
 */
export function nextDayOrder(
  existing: { day_name: string | null; day_order: number | null }[],
  newDayName: string | null,
): number | null {
  const day = (newDayName ?? "").trim();
  if (!day) return null;
  const match = existing.find(
    (e) => (e.day_name ?? "").trim().toLowerCase() === day.toLowerCase(),
  );
  if (match?.day_order != null) return match.day_order;
  const max = existing.reduce((acc, e) => Math.max(acc, e.day_order ?? 0), 0);
  return max + 1;
}

export interface RoutineSnapshotEntry {
  exercise_id: string;
  name: string;
  primary_muscle: string | null;
  day_name: string | null;
  day_order: number | null;
  order_index: number;
  target_sets: number | null;
  target_reps: string | null;
  target_rir: number | null;
}

/**
 * "Foto del plan al iniciar" (sessions.routine_exercise_snapshot): ordena
 * los ejercicios de la rutina por día y posición. Inmutable respecto a
 * ediciones posteriores de la rutina.
 */
export function buildRoutineSnapshot(
  rows: (DayGroupInput & {
    exercise_id: string;
    exercise_name: string;
    primary_muscle: string | null;
    target_sets: number | null;
    target_reps: string | null;
    target_rir: number | null;
  })[],
): RoutineSnapshotEntry[] {
  return [...rows]
    .sort((a, b) => {
      const ao = a.day_order ?? Number.MAX_SAFE_INTEGER;
      const bo = b.day_order ?? Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return a.order_index - b.order_index;
    })
    .map((r) => ({
      exercise_id: r.exercise_id,
      name: r.exercise_name,
      primary_muscle: r.primary_muscle,
      day_name: r.day_name,
      day_order: r.day_order,
      order_index: r.order_index,
      target_sets: r.target_sets,
      target_reps: r.target_reps,
      target_rir: r.target_rir,
    }));
}

/** Etiqueta compacta de objetivo: "4×8-12 @RIR 2". Vacío si no hay objetivo. */
export function formatTargets(t: {
  target_sets: number | null;
  target_reps: string | null;
  target_rir: number | null;
}): string {
  const setsReps = [t.target_sets != null ? `${t.target_sets}×` : "", t.target_reps ?? ""]
    .join("")
    .replace(/×$/, "");
  const parts = [setsReps, t.target_rir != null ? `@RIR ${t.target_rir}` : ""].filter(Boolean);
  return parts.join(" ");
}