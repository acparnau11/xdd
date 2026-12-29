import Link from "next/link";
import { getServerClient } from "@/lib/supabase/server";
import {
  analyzeExercises,
  compareBlocks,
  compareExerciseAcrossBlocks,
  type AnalysisSetRow,
  type PhaseInfo,
} from "@/lib/training/analysis";
import { AnalysisView } from "@/components/training/analysis-view";
import { StatTile } from "@/components/ui/stat";
import { EmptyState } from "@/components/ui/states";
import { ArrowLeft, Dumbbell, Layers, TrendingUp } from "lucide-react";

export const metadata = { title: "Análisis de entrenamiento" };

/** Fila cruda de session_sets con embebidos (PostgREST: to-one puede venir objeto o array). */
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

export default async function TrainingAnalysisPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: setRows }, { data: phaseRows }] = await Promise.all([
    supabase
      .from("session_sets")
      .select(
        "session_id, exercise_id, reps, weight_kg, is_warmup, created_at, sessions(session_date), exercises(name, primary_muscle)",
      )
      .eq("user_id", user.id)
      .limit(50_000),
    supabase
      .from("phases")
      .select("id, name, phase_type, start_date, end_date")
      .eq("user_id", user.id)
      .order("start_date"),
  ]);

  // Normaliza embebidos objeto/array (PostgREST to-one) y usa created_at como
  // fallback honesto de fecha si el embed de la sesión viniera vacío.
  const rows: AnalysisSetRow[] = ((setRows ?? []) as RawSetRow[]).map((s) => {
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

  const phases: PhaseInfo[] = (phaseRows ?? []) as PhaseInfo[];
  const exercises = analyzeExercises(rows);
  const blocks = compareBlocks(phases, rows);
  const deltas = compareExerciseAcrossBlocks(phases, rows);

  const sessionCount = new Set(rows.map((r) => r.session_id)).size;
  const totalEffectiveSets = exercises.reduce((acc, e) => acc + e.effectiveSets, 0);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Análisis de entrenamiento</h1>
          <p className="mt-0.5 text-xs text-ash">
            Progresión de cargas, récords personales y comparación entre bloques — solo series
            efectivas; 1RM estimado (Epley), nunca medido.
          </p>
        </div>
        <Link
          href="/training"
          className="inline-flex items-center gap-1.5 rounded-lg border border-edge bg-graphite/80 px-3 py-2 text-xs font-medium text-ash transition-colors hover:border-accent/40 hover:text-accent"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Training Center
        </Link>
      </header>

      {rows.length === 0 ? (
        <EmptyState
          title="Todavía no hay series que analizar"
          description="Registra series con peso y reps en Training Center; el análisis se construye sobre series efectivas (no calentamiento)."
          action={
            <Link
              href="/training"
              className="text-xs font-medium text-accent underline underline-offset-4 hover:text-accent-bright"
            >
              Ir a Training Center
            </Link>
          }
        />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="Ejercicios analizados"
              value={String(exercises.length)}
              icon={<Dumbbell className="size-4" aria-hidden />}
            />
            <StatTile
              label="Series efectivas"
              value={String(totalEffectiveSets)}
              icon={<TrendingUp className="size-4" aria-hidden />}
            />
            <StatTile
              label="Sesiones con datos"
              value={String(sessionCount)}
              icon={<Layers className="size-4" aria-hidden />}
            />
            <StatTile
              label="Ejercicios en ≥2 bloques"
              value={String(deltas.length)}
              icon={<Layers className="size-4" aria-hidden />}
            />
          </section>

          <AnalysisView exercises={exercises} blocks={blocks} deltas={deltas} />
        </>
      )}
    </div>
  );
}