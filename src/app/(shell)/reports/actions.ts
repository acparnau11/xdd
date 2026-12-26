"use server";

import { revalidatePath } from "next/cache";
import { getServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { buildReport, type ReportContent } from "@/lib/reports/aggregate";
import { calculateRecoveryScore, DEFAULT_RECOVERY_WEIGHTS } from "@/lib/calculations/recovery";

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

/**
 * Genera un informe del periodo: agrega datos reales de todos los módulos,
 * construye el contenido estructurado (hechos/tendencias/hipótesis/
 * recomendaciones/huecos) y lo persiste en la tabla reports.
 */
export async function generateReportAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const start = formData.get("start") as string;
  const end = formData.get("end") as string;
  const periodType = (formData.get("period_type") as string) ?? "custom";
  if (!start || !end) return { error: "Indica fecha inicio y fin" };
  if (end < start) return { error: "El fin no puede ser anterior al inicio" };

  // --- Fetch paralelo de todos los dominios del periodo ---
  const [
    { data: weights }, { data: nutrition }, { data: sessions }, { data: sets },
    { data: sleep }, { data: recovery }, { data: cardio }, { data: steps },
    { data: exercises },
  ] = await Promise.all([
    supabase.from("weight_logs").select("logged_at, weight_kg").eq("user_id", userId).gte("logged_at", start).lte("logged_at", end).order("logged_at"),
    supabase.from("nutrition_logs").select("logged_at, kcal, protein_g, carbs_g, fat_g").eq("user_id", userId).gte("logged_at", start).lte("logged_at", end),
    supabase.from("sessions").select("id, session_date, status").eq("user_id", userId).eq("status", "completed").gte("session_date", start).lte("session_date", end),
    supabase.from("session_sets").select("session_id, reps, weight_kg, is_warmup, exercise_id").eq("user_id", userId),
    supabase.from("sleep_logs").select("sleep_date, duration_hours").eq("user_id", userId).gte("sleep_date", start).lte("sleep_date", end),
    supabase.from("recovery_logs").select("recovery_date, sleep_date, duration_hours, quality, hrv_ms, fatigue, soreness, stress").eq("user_id", userId).gte("recovery_date", start).lte("recovery_date", end),
    supabase.from("cardio_logs").select("cardio_date, duration_min").eq("user_id", userId).gte("cardio_date", start).lte("cardio_date", end),
    supabase.from("steps_logs").select("step_date, steps").eq("user_id", userId).gte("step_date", start).lte("step_date", end),
    supabase.from("exercises").select("id, primary_muscle").or(`user_id.eq.${userId},user_id.is.null`),
  ]);

  // exercise_id → primary_muscle
  const muscleOf = new Map<string, string>();
  for (const e of (exercises ?? []) as { id: string; primary_muscle: string }[]) {
    muscleOf.set(e.id, e.primary_muscle);
  }

  // Sesiones → tonnage y series efectivas
  const sessionMuscles = new Map<string, Set<string>>();
  const sessionStats = new Map<string, { tonnage: number; sets: number }>();
  for (const s of (sets ?? []) as { session_id: string; reps: number | null; weight_kg: number | null; is_warmup: boolean; exercise_id: string }[]) {
    const stats = sessionStats.get(s.session_id) ?? { tonnage: 0, sets: 0 };
    if (!s.is_warmup) {
      stats.tonnage += (s.reps ?? 0) * (s.weight_kg ?? 0);
      stats.sets += 1;
      const muscles = sessionMuscles.get(s.session_id) ?? new Set<string>();
      muscles.add(muscleOf.get(s.exercise_id) ?? "otro");
      sessionMuscles.set(s.session_id, muscles);
    }
    sessionStats.set(s.session_id, stats);
  }

  const completedIds = new Set(
    ((sessions ?? []) as { id: string }[]).map((s) => s.id),
  );

  // Score de recuperación por día (para el informe)
  const recScores = ((recovery ?? []) as {
    recovery_date: string; hrv_ms: number | null; fatigue: number | null;
    soreness: number | null; stress: number | null;
  }[]).map((r) => ({
    date: r.recovery_date,
    score: calculateRecoveryScore(
      { hrvMs: r.hrv_ms ?? undefined, fatigue: r.fatigue ?? undefined, soreness: r.soreness ?? undefined, stress: r.stress ?? undefined },
      DEFAULT_RECOVERY_WEIGHTS,
    ).score,
  }));

  const content: ReportContent = buildReport({
    period: { start, end },
    weights: ((weights ?? []) as { logged_at: string; weight_kg: number }[]).map((w) => ({
      date: w.logged_at, kg: Number(w.weight_kg),
    })),
    nutrition: ((nutrition ?? []) as { logged_at: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number }[]).map((n) => ({
      date: n.logged_at, kcal: Number(n.kcal), protein_g: Number(n.protein_g), carbs_g: Number(n.carbs_g), fat_g: Number(n.fat_g),
    })),
    sessions: [...completedIds].map((id) => {
      const stats = sessionStats.get(id) ?? { tonnage: 0, sets: 0 };
      const date = ((sessions ?? []) as { id: string; session_date: string }[]).find((s) => s.id === id)?.session_date ?? start;
      return {
        date,
        tonnage: stats.tonnage,
        effectiveSets: stats.sets,
        muscles: [...(sessionMuscles.get(id) ?? [])],
      };
    }),
    sleep: ((sleep ?? []) as { sleep_date: string; duration_hours: number | null }[]).map((s) => ({
      date: s.sleep_date, hours: s.duration_hours != null ? Number(s.duration_hours) : null,
    })),
    recovery: recScores,
    cardio: ((cardio ?? []) as { cardio_date: string; duration_min: number | null }[]).map((c) => ({
      date: c.cardio_date, minutes: c.duration_min ?? 0,
    })),
    steps: ((steps ?? []) as { step_date: string; steps: number }[]).map((s) => ({
      date: s.step_date, steps: s.steps,
    })),
  });

  const { error } = await supabase.from("reports").insert({
    user_id: userId,
    period_type: periodType,
    period_start: start,
    period_end: end,
    content: content as unknown as Record<string, unknown>,
    generated_by: "user",
    accepted: null,
  });
  if (error) return { error: error.message };

  revalidatePath("/reports");
  return { ok: "Informe generado" };
}

/** Marca un informe como aceptado/rechazado (control del atleta). */
export async function setReportAcceptance(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const id = formData.get("id") as string;
  const accepted = formData.get("accepted") === "true";
  if (!id) return { error: "Falta el informe" };

  const { error } = await supabase
    .from("reports")
    .update({ accepted })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/reports");
  return { ok: accepted ? "Informe aceptado" : "Informe marcado como rechazado" };
}