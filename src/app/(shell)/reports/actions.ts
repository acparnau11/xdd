"use server";

import { revalidatePath } from "next/cache";
import { getServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { buildReport, type ReportContent } from "@/lib/reports/aggregate";
import { calculateRecoveryScore, DEFAULT_RECOVERY_WEIGHTS } from "@/lib/calculations/recovery";
import { isAiConfigured, missingAiEnvVars } from "@/lib/ai/config";
import { AiProviderError, getAiProvider } from "@/lib/ai/provider";
import { buildSystemPrompt, buildWeeklyReviewUserMessage } from "@/lib/ai/safety";
import { buildSportContext, type SportContextProfile } from "@/lib/ai/context";
import { buildInsights, type PhaseSnapshot } from "@/lib/intelligence/insights";
import type { AnalysisSetRow } from "@/lib/training/analysis";
import { weeklyReviewSchema } from "@/lib/validation/schemas";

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

// --- Revisión semanal con IA (Fase 4) ---

function isoDaysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

function dedupe(xs: string[]): string[] {
  return [...new Set(xs.map((x) => x.trim()).filter((x) => x.length > 0))];
}

interface RawSetRow60 {
  session_id: string;
  exercise_id: string;
  reps: number | null;
  weight_kg: number | null;
  is_warmup: boolean;
  created_at: string;
  sessions: { session_date: string }[] | { session_date: string } | null;
  exercises: { name: string; primary_muscle: string }[] | { name: string; primary_muscle: string } | null;
}

/**
 * Revisión semanal IA: los HECHOS y TENDENCIAS son deterministas (buildReport,
 * sin IA); la IA solo aporta hipótesis, recomendaciones y huecos de datos
 * (salida estructurada validada con Zod). El informe se persiste con
 * generated_by="ai" y queda pendiente de aceptación del atleta (approved flow).
 */
export async function generateWeeklyAiReviewAction(
  _prev: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  // Firma requerida por useFormState; la acción no necesita inputs del form.
  void _prev;
  void _formData;
  const userId = await requireUserId();
  if (!isAiConfigured()) {
    return { error: `La IA no está configurada en el servidor. Faltan: ${missingAiEnvVars().join(", ")}.` };
  }
  const supabase = await getServerClient();

  const end = isoDaysAgo(0);
  const start = isoDaysAgo(6); // últimos 7 días (inclusive hoy)
  const sixtyDaysAgoIso = new Date(Date.now() - 60 * 86400000).toISOString();

  const [
    { data: profile }, { data: phases }, { data: weightRows }, { data: nutritionRows },
    { data: setRows }, { data: sleepRows }, { data: recoveryRows },
    { data: cardioRows }, { data: stepsRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("sex, birth_date, height_cm, current_weight_kg, target_weight_kg, body_fat_pct, training_years, training_days_per_week, activity_level")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("phases")
      .select("name, phase_type, start_date, end_date, target_weight_kg, target_kcal, target_protein_g")
      .eq("user_id", userId)
      .order("start_date", { ascending: false })
      .limit(50),
    supabase
      .from("weight_logs")
      .select("logged_at, weight_kg")
      .eq("user_id", userId)
      .gte("logged_at", isoDaysAgo(90))
      .order("logged_at", { ascending: true })
      .limit(365),
    supabase
      .from("nutrition_logs")
      .select("logged_at, kcal, protein_g")
      .eq("user_id", userId)
      .gte("logged_at", isoDaysAgo(30)),
    supabase
      .from("session_sets")
      .select("session_id, exercise_id, reps, weight_kg, is_warmup, created_at, sessions(session_date), exercises(name, primary_muscle)")
      .eq("user_id", userId)
      .gte("created_at", sixtyDaysAgoIso)
      .limit(10_000),
    supabase
      .from("sleep_logs")
      .select("sleep_date, duration_hours")
      .eq("user_id", userId)
      .gte("sleep_date", isoDaysAgo(30)),
    supabase
      .from("recovery_logs")
      .select("recovery_date, hrv_ms, fatigue, soreness, stress")
      .eq("user_id", userId)
      .gte("recovery_date", isoDaysAgo(14)),
    supabase
      .from("cardio_logs")
      .select("cardio_date, duration_min")
      .eq("user_id", userId)
      .gte("cardio_date", start)
      .lte("cardio_date", end),
    supabase
      .from("steps_logs")
      .select("step_date, steps")
      .eq("user_id", userId)
      .gte("step_date", start)
      .lte("step_date", end),
  ]);

  const today = end;
  const activePhase = ((phases ?? []) as (PhaseSnapshot & { id?: string })[])
    .filter((p) => p.start_date <= today && (p.end_date == null || p.end_date >= today))
    .sort((a, b) => b.start_date.localeCompare(a.start_date))[0] ?? null;

  const sets: AnalysisSetRow[] = ((setRows ?? []) as RawSetRow60[]).map((s) => {
    const sess = Array.isArray(s.sessions) ? s.sessions[0] : s.sessions;
    const ex = Array.isArray(s.exercises) ? s.exercises[0] : s.exercises;
    return {
      session_id: s.session_id,
      session_date: sess?.session_date ?? s.created_at.slice(0, 10),
      exercise_id: s.exercise_id,
      exercise_name: ex?.name ?? "—",
      primary_muscle: ex?.primary_muscle ?? "",
      reps: s.reps,
      weight_kg: s.weight_kg,
      is_warmup: s.is_warmup,
    };
  });

  const weights90 = ((weightRows ?? []) as { logged_at: string; weight_kg: string | number }[]).map((w) => ({
    date: w.logged_at.slice(0, 10),
    weight_kg: Number(w.weight_kg),
  }));
  const nutrition30 = ((nutritionRows ?? []) as { logged_at: string; kcal: string | number; protein_g: string | number }[]).map((n) => ({
    date: n.logged_at.slice(0, 10),
    kcal: Number(n.kcal),
    protein_g: Number(n.protein_g),
  }));
  const sleep30 = ((sleepRows ?? []) as { sleep_date: string; duration_hours: string | number | null }[]).map((s) => ({
    date: s.sleep_date,
    hours: s.duration_hours != null ? Number(s.duration_hours) : null,
  }));
  const recovery14 = ((recoveryRows ?? []) as { recovery_date: string; hrv_ms: string | number | null; fatigue: string | number | null; soreness: string | number | null; stress: string | number | null }[]).map((r) => ({
    date: r.recovery_date,
    hrv_ms: r.hrv_ms != null ? Number(r.hrv_ms) : null,
    fatigue: r.fatigue != null ? Number(r.fatigue) : null,
    soreness: r.soreness != null ? Number(r.soreness) : null,
    stress: r.stress != null ? Number(r.stress) : null,
  }));

  // --- Contenido determinista (hechos + tendencias, sin IA) ---
  const sessionById = new Map<string, { date: string; tonnage: number; sets: number; muscles: Set<string> }>();
  for (const s of sets) {
    if (s.session_date < start || s.session_date > end) continue;
    const entry = sessionById.get(s.session_id) ?? { date: s.session_date, tonnage: 0, sets: 0, muscles: new Set<string>() };
    if (!s.is_warmup) {
      entry.tonnage += (s.reps ?? 0) * (s.weight_kg ?? 0);
      entry.sets += 1;
      if (s.primary_muscle) entry.muscles.add(s.primary_muscle);
    }
    sessionById.set(s.session_id, entry);
  }

  const deterministic: ReportContent = buildReport({
    period: { start, end },
    weights: weights90.filter((w) => w.date >= start && w.date <= end).map((w) => ({ date: w.date, kg: w.weight_kg })),
    nutrition: nutrition30.filter((n) => n.date >= start && n.date <= end).map((n) => ({
      date: n.date, kcal: n.kcal, protein_g: n.protein_g, carbs_g: 0, fat_g: 0,
    })),
    sessions: [...sessionById.values()].map((entry) => ({
      date: entry.date, tonnage: entry.tonnage, effectiveSets: entry.sets, muscles: [...entry.muscles],
    })),
    sleep: sleep30.filter((s) => s.date >= start && s.date <= end),
    recovery: recovery14
      .filter((r) => r.date >= start && r.date <= end)
      .map((r) => ({
        date: r.date,
        score: calculateRecoveryScore(
          { hrvMs: r.hrv_ms ?? undefined, fatigue: r.fatigue ?? undefined, soreness: r.soreness ?? undefined, stress: r.stress ?? undefined },
          DEFAULT_RECOVERY_WEIGHTS,
        ).score,
      })),
    cardio: ((cardioRows ?? []) as { cardio_date: string; duration_min: string | number | null }[]).map((c) => ({
      date: c.cardio_date, minutes: c.duration_min != null ? Number(c.duration_min) : 0,
    })),
    steps: ((stepsRows ?? []) as { step_date: string; steps: string | number }[]).map((s) => ({
      date: s.step_date, steps: Number(s.steps),
    })),
  });

  // --- Contexto estructurado + insights (para el system prompt) ---
  const insights = buildInsights({
    weightSeries: weights90,
    phase: activePhase,
    sets,
    nutrition: nutrition30,
    sleep: sleep30,
    today,
  });
  const context = buildSportContext({
    today,
    profile: (profile as SportContextProfile | null) ?? null,
    phase: activePhase,
    weights: weights90,
    nutrition: nutrition30,
    sets,
    sleep: sleep30,
    recovery: recovery14,
    insights,
  });

  // --- Llamada estructurada al proveedor (salida validada con Zod) ---
  const provider = getAiProvider();
  let aiLists: { hypotheses: string[]; recommendations: string[]; data_gaps: string[] };
  let aiModel = "";
  try {
    const { parsed, model, refusal, usage } = await provider.completeStructured(
      {
        system: buildSystemPrompt("weekly_review", context),
        messages: [{ role: "user", content: buildWeeklyReviewUserMessage(deterministic as unknown as Record<string, unknown>) }],
        maxTokens: 16000,
        effort: "high",
      },
      weeklyReviewSchema,
    );
    if (refusal) {
      return { error: `El proveedor de IA rechazó la revisión (categoría: ${refusal}).` };
    }
    aiLists = parsed;
    aiModel = model;
    await supabase.from("ai_interactions").insert({
      user_id: userId,
      purpose: "weekly_review",
      model,
      prompt_tokens: usage.inputTokens,
      completion_tokens: usage.outputTokens,
      cost_usd: usage.costUsd,
    });
  } catch (error) {
    if (error instanceof AiProviderError) return { error: error.message };
    return { error: "Error inesperado al generar la revisión semanal con IA." };
  }

  // --- Merge: hechos/tendencias deterministas + aportación de la IA ---
  const content: ReportContent = {
    period: deterministic.period,
    measured_facts: deterministic.measured_facts,
    trends: deterministic.trends,
    hypotheses: dedupe([...deterministic.hypotheses, ...aiLists.hypotheses]),
    recommendations: dedupe([...deterministic.recommendations, ...aiLists.recommendations]),
    data_gaps: dedupe([...deterministic.data_gaps, ...aiLists.data_gaps]),
    raw: { generated_by: "ai", model: aiModel },
  };

  const { error } = await supabase.from("reports").insert({
    user_id: userId,
    period_type: "weekly",
    period_start: start,
    period_end: end,
    content: content as unknown as Record<string, unknown>,
    generated_by: "ai",
    accepted: null,
  });
  if (error) return { error: error.message };

  revalidatePath("/reports");
  return { ok: "Revisión semanal IA generada (pendiente de tu aceptación)" };
}