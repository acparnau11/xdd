"use server";

import { revalidatePath } from "next/cache";
import { sessionSetSchema } from "@/lib/validation/schemas";
import { getServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { buildRoutineSnapshot, type RoutineSnapshotEntry } from "@/lib/training/routine";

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

/** Fila cruda de routine_exercises con el ejercicio embebido (objeto o array). */
interface RoutineExerciseDbRow {
  exercise_id: string;
  day_name: string | null;
  day_order: number | null;
  order_index: number;
  target_sets: number | null;
  target_reps: string | null;
  target_rir: number | null;
  exercises: { name: string; primary_muscle: string } | { name: string; primary_muscle: string }[] | null;
}

/** Inicia una sesión de entrenamiento (status in_progress). */
export async function startSession(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const routineId = (formData.get("routine_id") as string) || null;
  const note = (formData.get("note") as string) || null;

  // "Foto del plan al iniciar": si hay rutina, se snapshotean sus ejercicios
  // para que el plan quede inmutable aunque la rutina cambie después.
  let snapshot: RoutineSnapshotEntry[] | null = null;
  if (routineId) {
    const { data: routine } = await supabase
      .from("routines")
      .select("id")
      .eq("id", routineId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!routine) return { error: "Rutina no encontrada" };

    const { data: rx } = await supabase
      .from("routine_exercises")
      .select("exercise_id, day_name, day_order, order_index, target_sets, target_reps, target_rir, exercises(name, primary_muscle)")
      .eq("routine_id", routineId)
      .eq("user_id", userId);

    snapshot = buildRoutineSnapshot(
      ((rx ?? []) as RoutineExerciseDbRow[]).map((r) => {
        const ex = Array.isArray(r.exercises) ? r.exercises[0] : r.exercises;
        return {
          exercise_id: r.exercise_id,
          exercise_name: ex?.name ?? "—",
          primary_muscle: ex?.primary_muscle ?? null,
          day_name: r.day_name,
          day_order: r.day_order,
          order_index: r.order_index,
          target_sets: r.target_sets,
          target_reps: r.target_reps,
          target_rir: r.target_rir,
        };
      }),
    );
  }

  const { data, error } = await supabase
    .from("sessions")
    .insert({
      user_id: userId,
      routine_id: routineId || null,
      routine_exercise_snapshot: snapshot,
      note: note || null,
      started_at: new Date().toISOString(),
      status: "in_progress",
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  revalidatePath("/training");
  return { ok: `Sesión iniciada (${data.id.slice(0, 8)}…)` };
}

/** Añade una serie a la sesión activa. Validación Zod + comprobación de propiedad. */
export async function addSet(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    raw[k] = v === "" ? null : v;
  });
  raw.reps = raw.reps === null ? null : Number(raw.reps);
  raw.weight_kg = raw.weight_kg === null ? null : Number(raw.weight_kg);
  raw.rir = raw.rir === null ? null : Number(raw.rir);
  raw.rpe = raw.rpe === null ? null : Number(raw.rpe);
  raw.rest_seconds = raw.rest_seconds === null ? null : Number(raw.rest_seconds);
  raw.set_number = raw.set_number === null ? 1 : Number(raw.set_number);
  raw.is_warmup = raw.is_warmup === "on" || raw.is_warmup === true;

  const parsed = sessionSetSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  // La sesión debe pertenecer al usuario y estar en curso
  const sessionId = formData.get("session_id") as string;
  if (!sessionId) return { error: "Falta la sesión" };
  const { data: session } = await supabase
    .from("sessions")
    .select("id, status, user_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session || session.user_id !== userId) return { error: "Sesión no encontrada" };
  if (session.status !== "in_progress") return { error: "La sesión ya está cerrada" };

  const { error } = await supabase.from("session_sets").insert({
    session_id: sessionId,
    user_id: userId,
    exercise_id: parsed.data.exercise_id,
    set_number: parsed.data.set_number,
    reps: parsed.data.reps ?? null,
    weight_kg: parsed.data.weight_kg ?? null,
    rir: parsed.data.rir ?? null,
    rpe: parsed.data.rpe ?? null,
    rest_seconds: parsed.data.rest_seconds ?? null,
    tempo: parsed.data.tempo ?? null,
    technique: parsed.data.technique ?? null,
    is_warmup: parsed.data.is_warmup ?? false,
    note: parsed.data.note ?? null,
  });
  if (error) return { error: error.message };

  revalidatePath("/training");
  return { ok: "Serie registrada" };
}

/** Elimina una serie (corrección rápida durante el entreno). */
export async function deleteSet(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const setId = formData.get("set_id") as string;
  if (!setId) return { error: "Falta la serie" };

  const { error } = await supabase
    .from("session_sets")
    .delete()
    .eq("id", setId)
    .eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/training");
  return { ok: "Serie eliminada" };
}

/** Finaliza la sesión: duración calculada en servidor. */
export async function finishSession(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const sessionId = formData.get("session_id") as string;
  if (!sessionId) return { error: "Falta la sesión" };

  const { data: session } = await supabase
    .from("sessions")
    .select("id, started_at, user_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!session || session.user_id !== userId) return { error: "Sesión no encontrada" };

  const startedAt = session.started_at ? new Date(session.started_at).getTime() : Date.now();
  const durationMin = Math.max(0, Math.round((Date.now() - startedAt) / 60000));

  const { error } = await supabase
    .from("sessions")
    .update({
      status: "completed",
      finished_at: new Date().toISOString(),
      duration_min: durationMin,
    })
    .eq("id", sessionId)
    .eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/training");
  revalidatePath("/dashboard");
  return { ok: `Sesión finalizada (${durationMin} min)` };
}