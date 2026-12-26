"use server";

import { revalidatePath } from "next/cache";
import { routineSchema, routineExerciseSchema } from "@/lib/validation/schemas";
import { getServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { nextDayOrder } from "@/lib/training/routine";

export interface ActionState {
  error?: string;
  ok?: string;
}

async function requireUserId(): Promise<string> {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return user.id;
}

function str(v: FormDataEntryValue | null): string | null {
  const s = (v as string | null)?.trim();
  return s ? s : null;
}

/** Crea o actualiza una rutina (nombre, split, fase/bloque, notas). */
export async function upsertRoutine(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const id = str(formData.get("id"));
  const parsed = routineSchema.safeParse({
    name: formData.get("name"),
    split_type: str(formData.get("split_type")) ?? "custom",
    phase_id: str(formData.get("phase_id")),
    note: str(formData.get("note")),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  if (id) {
    const { error } = await supabase
      .from("routines")
      .update(parsed.data)
      .eq("id", id)
      .eq("user_id", userId);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase
      .from("routines")
      .insert({ user_id: userId, ...parsed.data });
    if (error) return { error: error.message };
  }

  revalidatePath("/training");
  return { ok: id ? "Rutina actualizada" : "Rutina creada" };
}

/** Elimina una rutina (sus exercises se borran en cascade). */
export async function deleteRoutine(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const id = str(formData.get("id"));
  if (!id) return { error: "Falta la rutina" };

  const { error } = await supabase.from("routines").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/training");
  return { ok: "Rutina eliminada" };
}

/**
 * Añade un ejercicio a una rutina. El orden es automático:
 * order_index = posición sequential; day_order se reutiliza si el día
 * ya existe (tolerante a mayúsculas/espacios) o se asigna el siguiente.
 */
export async function addRoutineExercise(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const routineId = str(formData.get("routine_id"));
  if (!routineId) return { error: "Falta la rutina" };

  // La rutina debe existir y pertenecer al usuario
  const { data: routine } = await supabase
    .from("routines")
    .select("id")
    .eq("id", routineId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!routine) return { error: "Rutina no encontrada" };

  const exerciseId = str(formData.get("exercise_id"));
  if (!exerciseId) return { error: "Selecciona un ejercicio" };

  const parsed = routineExerciseSchema.safeParse({
    routine_id: routineId,
    exercise_id: exerciseId,
    day_name: str(formData.get("day_name")),
    target_sets: formData.get("target_sets") ? Number(formData.get("target_sets")) : null,
    target_reps: str(formData.get("target_reps")),
    target_rir: formData.get("target_rir") ? Number(formData.get("target_rir")) : null,
    note: str(formData.get("note")),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  // El ejercicio debe ser accesible: propio o de la biblioteca global
  const { data: exercise } = await supabase
    .from("exercises")
    .select("id")
    .eq("id", parsed.data.exercise_id)
    .or(`user_id.eq.${userId},user_id.is.null`)
    .maybeSingle();
  if (!exercise) return { error: "Ejercicio no disponible" };

  // Orden automático sobre lo ya existente en la rutina
  const { data: existing } = await supabase
    .from("routine_exercises")
    .select("day_name, day_order")
    .eq("routine_id", routineId)
    .eq("user_id", userId);
  const existingRows = (existing ?? []) as { day_name: string | null; day_order: number | null }[];
  const orderIndex = existingRows.length;
  const dayOrder = nextDayOrder(existingRows, parsed.data.day_name ?? null);

  const { error } = await supabase.from("routine_exercises").insert({
    routine_id: routineId,
    user_id: userId,
    exercise_id: parsed.data.exercise_id,
    day_name: parsed.data.day_name ?? null,
    day_order: dayOrder,
    order_index: orderIndex,
    target_sets: parsed.data.target_sets ?? null,
    target_reps: parsed.data.target_reps ?? null,
    target_rir: parsed.data.target_rir ?? null,
    note: parsed.data.note ?? null,
  });
  if (error) return { error: error.message };

  revalidatePath("/training");
  return { ok: "Ejercicio añadido" };
}

/** Elimina un ejercicio de una rutina. */
export async function deleteRoutineExercise(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const id = str(formData.get("id"));
  if (!id) return { error: "Falta el ejercicio" };

  const { error } = await supabase
    .from("routine_exercises")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/training");
  return { ok: "Ejercicio eliminado" };
}