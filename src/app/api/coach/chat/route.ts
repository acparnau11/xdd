import { NextResponse, type NextRequest } from "next/server";
import { getServerClient } from "@/lib/supabase/server";
import { isAiConfigured, missingAiEnvVars } from "@/lib/ai/config";
import { AiProviderError, getAiProvider, type AiMessage, type AiResult, type AiStreamEvent } from "@/lib/ai/provider";
import { buildSystemPrompt } from "@/lib/ai/safety";
import { buildSportContext, type SportContextProfile } from "@/lib/ai/context";
import { buildInsights, type PhaseSnapshot } from "@/lib/intelligence/insights";
import type { AnalysisSetRow } from "@/lib/training/analysis";
import { coachChatSchema } from "@/lib/validation/schemas";

/**
 * Coach Mode — chat con datos reales (POST /api/coach/chat).
 *
 * - Auth obligatoria (RLS owner_all + filtro user_id explícito como doble defense).
 * - IA sin configurar → 503 honesto con las variables que faltan (nunca simula).
 * - Input validado con Zod (límite 4000 caracteres).
 * - Respuesta en streaming (text/plain); el mensaje del usuario se persiste
 *   antes de llamar al proveedor y la respuesta + uso se persisten al terminar.
 */

function isoDaysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

interface RawSetRow {
  session_id: string;
  exercise_id: string;
  reps: number | null;
  weight_kg: number | null;
  is_warmup: boolean;
  created_at: string;
  sessions: { session_date: string }[] | { session_date: string } | null;
  exercises: { name: string; primary_muscle: string }[] | { name: string; primary_muscle: string } | null;
}

function errorStatusFor(error: unknown): number {
  if (error instanceof AiProviderError) {
    switch (error.kind) {
      case "not_configured":
      case "auth":
        return 503;
      case "rate_limit":
        return 429;
      default:
        return 502;
    }
  }
  return 500;
}

function errorMessageFor(error: unknown): string {
  if (error instanceof AiProviderError) return error.message;
  return "Error inesperado al contactar con el proveedor de IA.";
}

export async function POST(request: NextRequest) {
  // --- Auth ---
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  // --- IA configurada? (honesto, sin simulaciones) ---
  if (!isAiConfigured()) {
    return NextResponse.json(
      { error: `La IA no está configurada en el servidor. Faltan: ${missingAiEnvVars().join(", ")}. Edita .env.local y reinicia el servidor.` },
      { status: 503 },
    );
  }

  // --- Body validado ---
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const parsed = coachChatSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "Input inválido" }, { status: 400 });
  }
  const { message, purpose } = parsed.data;

  try {
    const today = isoDaysAgo(0);
    const sixtyDaysAgoIso = new Date(Date.now() - 60 * 86400000).toISOString();

    // --- Datos reales para el contexto estructurado (paralelo) ---
    const [
      { data: profile }, { data: phases }, { data: weights }, { data: nutrition },
      { data: setRows }, { data: sleep }, { data: recovery }, { data: history },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("sex, birth_date, height_cm, current_weight_kg, target_weight_kg, body_fat_pct, training_years, training_days_per_week, activity_level")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("phases")
        .select("name, phase_type, start_date, end_date, target_weight_kg, target_kcal, target_protein_g")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false })
        .limit(50),
      supabase
        .from("weight_logs")
        .select("logged_at, weight_kg")
        .eq("user_id", user.id)
        .gte("logged_at", isoDaysAgo(90))
        .order("logged_at", { ascending: true })
        .limit(365),
      supabase
        .from("nutrition_logs")
        .select("logged_at, kcal, protein_g")
        .eq("user_id", user.id)
        .gte("logged_at", isoDaysAgo(30)),
      supabase
        .from("session_sets")
        .select("session_id, exercise_id, reps, weight_kg, is_warmup, created_at, sessions(session_date), exercises(name, primary_muscle)")
        .eq("user_id", user.id)
        .gte("created_at", sixtyDaysAgoIso)
        .limit(10_000),
      supabase
        .from("sleep_logs")
        .select("sleep_date, duration_hours")
        .eq("user_id", user.id)
        .gte("sleep_date", isoDaysAgo(30)),
      supabase
        .from("recovery_logs")
        .select("recovery_date, hrv_ms, fatigue, soreness, stress")
        .eq("user_id", user.id)
        .gte("recovery_date", isoDaysAgo(14)),
      supabase
        .from("ai_conversations")
        .select("role, content")
        .eq("user_id", user.id)
        .in("role", ["user", "assistant"])
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    // Fase activa: hoy dentro de [start, end ?? ∞)
    const activePhase = ((phases ?? []) as PhaseSnapshot[])
      .filter((p) => p.start_date <= today && (p.end_date == null || p.end_date >= today))
      .sort((a, b) => b.start_date.localeCompare(a.start_date))[0] ?? null;

    // Series → filas de análisis (normaliza embebidos; fallback honesto de fecha)
    const sets: AnalysisSetRow[] = ((setRows ?? []) as RawSetRow[]).map((s) => {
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

    const weightSeries = ((weights ?? []) as { logged_at: string; weight_kg: string | number }[]).map((w) => ({
      date: w.logged_at.slice(0, 10),
      weight_kg: Number(w.weight_kg),
    }));

    const insights = buildInsights({
      weightSeries,
      phase: activePhase,
      sets,
      nutrition: ((nutrition ?? []) as { logged_at: string; kcal: string | number; protein_g: string | number }[]).map((n) => ({
        date: n.logged_at.slice(0, 10),
        kcal: Number(n.kcal),
        protein_g: Number(n.protein_g),
      })),
      sleep: ((sleep ?? []) as { sleep_date: string; duration_hours: string | number | null }[]).map((s) => ({
        date: s.sleep_date,
        hours: s.duration_hours != null ? Number(s.duration_hours) : null,
      })),
      today,
    });

    const context = buildSportContext({
      today,
      profile: (profile as SportContextProfile | null) ?? null,
      phase: activePhase,
      weights: weightSeries,
      nutrition: ((nutrition ?? []) as { logged_at: string; kcal: string | number; protein_g: string | number }[]).map((n) => ({
        date: n.logged_at.slice(0, 10),
        kcal: Number(n.kcal),
        protein_g: Number(n.protein_g),
      })),
      sets,
      sleep: ((sleep ?? []) as { sleep_date: string; duration_hours: string | number | null }[]).map((s) => ({
        date: s.sleep_date,
        hours: s.duration_hours != null ? Number(s.duration_hours) : null,
      })),
      recovery: ((recovery ?? []) as { recovery_date: string; hrv_ms: string | number | null; fatigue: string | number | null; soreness: string | number | null; stress: string | number | null }[]).map((r) => ({
        date: r.recovery_date,
        hrv_ms: r.hrv_ms != null ? Number(r.hrv_ms) : null,
        fatigue: r.fatigue != null ? Number(r.fatigue) : null,
        soreness: r.soreness != null ? Number(r.soreness) : null,
        stress: r.stress != null ? Number(r.stress) : null,
      })),
      insights,
    });

    // --- Historial previo → messages (empezar siempre por user) ---
    const historyRows = ((history ?? []) as { role: string; content: string }[]).reverse();
    const historyMessages: AiMessage[] = historyRows
      .filter((h) => h.role === "user" || h.role === "assistant")
      .map((h) => ({ role: h.role as AiMessage["role"], content: h.content }));
    while (historyMessages.length > 0 && historyMessages[0].role !== "user") {
      historyMessages.shift();
    }

    const messages: AiMessage[] = [...historyMessages, { role: "user", content: message }];

    // --- Persistir el mensaje del usuario antes de llamar al proveedor ---
    const { error: convError } = await supabase.from("ai_conversations").insert({
      user_id: user.id,
      role: "user",
      content: message,
    });
    if (convError) {
      return NextResponse.json({ error: convError.message }, { status: 500 });
    }

    // --- Llamar al proveedor ---
    const provider = getAiProvider();
    const gen = provider.stream({
      system: buildSystemPrompt(purpose, context),
      messages,
      maxTokens: 16000,
      effort: "medium",
    });

    // Primer evento: si falla auth/conexión, aún podemos responder JSON honesto.
    let firstResult: IteratorResult<AiStreamEvent>;
    try {
      firstResult = await gen.next();
    } catch (error) {
      return NextResponse.json({ error: errorMessageFor(error) }, { status: errorStatusFor(error) });
    }
    if (firstResult.done) {
      return NextResponse.json({ error: "El proveedor de IA devolvió una respuesta vacía." }, { status: 502 });
    }

    const encoder = new TextEncoder();
    const bodyStream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          let current = firstResult;
          let finalResult: AiResult | null = null;
          while (true) {
            const value = current.value as AiStreamEvent;
            if (value.type === "text") {
              controller.enqueue(encoder.encode(value.text));
            } else {
              finalResult = value.result;
            }
            const next = await gen.next();
            if (next.done) break;
            current = next;
          }
          // Persistir respuesta + uso de tokens al terminar correctamente.
          if (finalResult) {
            const content = finalResult.refusal
              ? `[El proveedor de IA rechazó la petición${finalResult.refusal ? ` — categoría: ${finalResult.refusal}` : ""}.]`
              : finalResult.text;
            await supabase.from("ai_conversations").insert({
              user_id: user.id,
              role: "assistant",
              content,
              model: finalResult.model,
            });
            await supabase.from("ai_interactions").insert({
              user_id: user.id,
              purpose,
              model: finalResult.model,
              prompt_tokens: finalResult.usage.inputTokens,
              completion_tokens: finalResult.usage.outputTokens,
              cost_usd: finalResult.usage.costUsd,
            });
            if (finalResult.refusal) {
              controller.enqueue(
                encoder.encode(`\n\n⚠️ El proveedor de IA ha rechazado esta petición${finalResult.refusal ? ` (categoría: ${finalResult.refusal})` : ""}.`),
              );
            }
          }
          controller.close();
        } catch (error) {
          // Error a mitad de stream: la respuesta ya empezó; se informa inline.
          controller.enqueue(encoder.encode(`\n\n⚠️ ${errorMessageFor(error)}`));
          controller.close();
        }
      },
    });

    return new Response(bodyStream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    // Errores de la capa de datos (Supabase) o del proveedor antes del stream.
    if (error instanceof AiProviderError) {
      return NextResponse.json({ error: error.message }, { status: errorStatusFor(error) });
    }
    const message = error instanceof Error ? error.message : "Error desconocido";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

