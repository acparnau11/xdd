import { getServerClient } from "@/lib/supabase/server";
import { buildInsights, type InsightTone } from "@/lib/intelligence/insights";
import type { AnalysisSetRow } from "@/lib/training/analysis";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/cn";

export const metadata = { title: "Inteligencia" };

const PHASE_TYPE_LABEL: Record<string, string> = {
  bulking: "Volumen",
  cutting: "Definición",
  maintenance: "Mantenimiento",
  comp_prep: "Preparación competición",
  deload: "Descarga",
  other: "Otro",
};

const TONE_BADGE: Record<InsightTone, { tone: "bad" | "warn" | "ok" | "neutral"; label: string }> = {
  bad: { tone: "bad", label: "Crítico" },
  warn: { tone: "warn", label: "Atención" },
  good: { tone: "ok", label: "Positivo" },
  info: { tone: "neutral", label: "Info" },
};

const TONE_BORDER: Record<InsightTone, string> = {
  bad: "border-bad/40 bg-bad/5",
  warn: "border-warn/40 bg-warn/5",
  good: "border-ok/40 bg-ok/5",
  info: "border-edge bg-carbon/60",
};

interface RawSetRow {
  session_id: string;
  exercise_id: string;
  reps: number | null;
  weight_kg: number | null;
  is_warmup: boolean;
  created_at: string;
  sessions: { session_date: string } | { session_date: string }[] | null;
  exercises: { name: string; primary_muscle: string } | { name: string; primary_muscle: string }[] | null;
}

interface PhaseRow {
  id: string;
  name: string;
  phase_type: string;
  start_date: string;
  end_date: string | null;
  target_weight_kg: number | null;
  target_kcal: number | null;
  target_protein_g: number | null;
}

function isoDaysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

export default async function IntelligencePage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const sixtyDaysAgoIso = new Date(now.getTime() - 60 * 86400000).toISOString();

  const [
    { data: weights },
    { data: phases },
    { data: setRows },
    { data: nutrition },
    { data: sleep },
  ] = await Promise.all([
    supabase
      .from("weight_logs")
      .select("logged_at, weight_kg")
      .eq("user_id", user.id)
      .order("logged_at", { ascending: true })
      .limit(365),
    supabase
      .from("phases")
      .select("id, name, phase_type, start_date, end_date, target_weight_kg, target_kcal, target_protein_g")
      .eq("user_id", user.id)
      .order("start_date", { ascending: false })
      .limit(50),
    supabase
      .from("session_sets")
      .select("session_id, exercise_id, reps, weight_kg, is_warmup, created_at, sessions(session_date), exercises(name, primary_muscle)")
      .eq("user_id", user.id)
      .gte("created_at", sixtyDaysAgoIso)
      .limit(10_000),
    supabase
      .from("nutrition_logs")
      .select("logged_at, kcal, protein_g")
      .eq("user_id", user.id)
      .gte("logged_at", isoDaysAgo(30)),
    supabase
      .from("sleep_logs")
      .select("sleep_date, duration_hours")
      .eq("user_id", user.id)
      .gte("sleep_date", isoDaysAgo(30)),
  ]);

  // Fase activa: hoy dentro de [start, end ?? ∞)
  const activePhase = ((phases ?? []) as PhaseRow[])
    .filter((p) => p.start_date <= today && (p.end_date == null || p.end_date >= today))
    .sort((a, b) => b.start_date.localeCompare(a.start_date))[0] ?? null;

  // Series → filas de análisis (normaliza embebidos objeto/array; fallback de
  // fecha honesto con created_at si el embed de la sesión viniera vacío)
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

  const insights = buildInsights({
    weightSeries: ((weights ?? []) as { logged_at: string; weight_kg: number }[]).map((w) => ({
      date: w.logged_at,
      weight_kg: Number(w.weight_kg),
    })),
    phase: activePhase
      ? {
          name: activePhase.name,
          phase_type: activePhase.phase_type,
          start_date: activePhase.start_date,
          end_date: activePhase.end_date,
          target_weight_kg: activePhase.target_weight_kg,
          target_kcal: activePhase.target_kcal,
          target_protein_g: activePhase.target_protein_g,
        }
      : null,
    sets,
    nutrition: ((nutrition ?? []) as { logged_at: string; kcal: number; protein_g: number }[]).map(
      (n) => ({ date: n.logged_at, kcal: Number(n.kcal), protein_g: Number(n.protein_g) }),
    ),
    sleep: ((sleep ?? []) as { sleep_date: string; duration_hours: number | null }[]).map((s) => ({
      date: s.sleep_date,
      hours: s.duration_hours == null ? null : Number(s.duration_hours),
    })),
    today,
  });

  const counts = {
    bad: insights.filter((i) => i.tone === "bad").length,
    warn: insights.filter((i) => i.tone === "warn").length,
    good: insights.filter((i) => i.tone === "good").length,
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Performance Intelligence</h1>
        <p className="mt-0.5 text-xs text-ash">
          Cruce de peso, entrenamiento, nutrición y sueño con reglas transparentes — cada
          insight cita sus números; sin datos no se afirma nada. No es IA: es aritmética.
        </p>
      </header>

      {/* Fase activa */}
      <Card>
        <CardHeader
          title="Fase activa"
          subtitle={activePhase ? undefined : "Sin fase activa: crea una en el Planificador para contrastar objetivos."}
        />
        <CardBody>
          {activePhase ? (
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <p className="text-sm font-medium text-bone">{activePhase.name}</p>
                <p className="text-xs text-ash">
                  {PHASE_TYPE_LABEL[activePhase.phase_type] ?? activePhase.phase_type} ·{" "}
                  {activePhase.start_date} → {activePhase.end_date ?? "en curso"}
                </p>
              </div>
              <div className="ml-auto flex flex-wrap gap-2">
                {activePhase.target_weight_kg != null && (
                  <Badge tone="accent">Objetivo peso: {activePhase.target_weight_kg} kg</Badge>
                )}
                {activePhase.target_kcal != null && (
                  <Badge tone="neutral">Objetivo kcal: {activePhase.target_kcal}</Badge>
                )}
                {activePhase.target_protein_g != null && (
                  <Badge tone="neutral">Objetivo proteína: {activePhase.target_protein_g} g</Badge>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              title="Sin fase activa"
              description="Los insights que contrastan contra objetivos (peso, proteína) necesitan una fase activa en el Planificador."
            />
          )}
        </CardBody>
      </Card>

      {/* Resumen de severidad */}
      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-bad/30 bg-bad/5 p-3 text-center">
          <p className="tabular text-xl font-semibold text-bad">{counts.bad}</p>
          <p className="text-[11px] tracking-wide text-ash uppercase">Críticos</p>
        </div>
        <div className="rounded-xl border border-warn/30 bg-warn/5 p-3 text-center">
          <p className="tabular text-xl font-semibold text-warn">{counts.warn}</p>
          <p className="text-[11px] tracking-wide text-ash uppercase">Atención</p>
        </div>
        <div className="rounded-xl border border-ok/30 bg-ok/5 p-3 text-center">
          <p className="tabular text-xl font-semibold text-ok">{counts.good}</p>
          <p className="text-[11px] tracking-wide text-ash uppercase">Positivos</p>
        </div>
      </section>

      {/* Insights */}
      <div className="grid gap-2">
        {insights.length === 0 ? (
          <EmptyState
            title="Sin insights"
            description="Registra datos en los módulos y volverán a aparecer análisis cruzados."
          />
        ) : (
          insights.map((i) => (
            <div key={i.id} className={cn("rounded-lg border p-3", TONE_BORDER[i.tone])}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-bone">{i.title}</p>
                <Badge tone={TONE_BADGE[i.tone].tone}>{TONE_BADGE[i.tone].label}</Badge>
              </div>
              <p className="mt-1 text-xs text-ash">{i.detail}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}