import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { StatTile } from "@/components/ui/stat";
import { SessionLogger, type LoggedSet } from "@/components/training/session-logger";
import { ExerciseLibrary, type ExerciseFull } from "@/components/training/exercise-library";
import { effectiveSetsByMuscle, totalTonnage, type SetInput } from "@/lib/calculations/strength";
import { Activity, Dumbbell, TrendingUp } from "lucide-react";

export const metadata = { title: "Entrenamiento" };

interface SessionRow {
  id: string;
  session_date: string;
  status: string;
  duration_min: number | null;
  started_at: string | null;
  finished_at: string | null;
}

interface SetRow {
  id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  rir: number | null;
  is_warmup: boolean;
  exercises: { name: string; primary_muscle: string } | null;
}

export default async function TrainingPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Sesión activa (si hay varias in_progress, la más reciente)
  const { data: activeRow } = await supabase
    .from("sessions")
    .select("id, session_date, status, started_at")
    .eq("user_id", user.id)
    .eq("status", "in_progress")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const activeSession = activeRow as SessionRow | null;

  // Series de la sesión activa + últimas 10 completadas
  const [{ data: activeSets }, { data: recentSessions }, { data: exercises }] =
    await Promise.all([
      activeSession
        ? supabase
            .from("session_sets")
            .select("id, session_id, exercise_id, set_number, reps, weight_kg, rir, is_warmup, exercises(name, primary_muscle)")
            .eq("session_id", activeSession.id)
            .order("created_at")
        : Promise.resolve({ data: [] as SetRow[] }),
      supabase
        .from("sessions")
        .select("id, session_date, status, duration_min, started_at, finished_at")
        .eq("user_id", user.id)
        .eq("status", "completed")
        .order("session_date", { ascending: false })
        .limit(10),
      supabase
        .from("exercises")
        .select("id, name, primary_muscle, secondary_muscles, equipment, movement_type, technique, variants, user_id")
        .or(`user_id.eq.${user.id},user_id.is.null`)
        .order("name")
        .limit(600),
    ]);

  const sets = (activeSets ?? []) as SetRow[];
  const completed = (recentSessions ?? []) as SessionRow[];
  const library = (exercises ?? []) as ExerciseFull[];

  // Series de los últimos 7 días para volumen por grupo muscular
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const { data: weekSets } = await supabase
    .from("session_sets")
    .select("reps, weight_kg, is_warmup, exercises(primary_muscle)")
    .eq("user_id", user.id)
    .gte("created_at", weekAgo.toISOString());

  // supabase-js tipa los embebidos como array; PostgREST devuelve objeto en
  // relaciones to-one. Normalizamos ambos casos.
  type WeekSetRow = {
    reps: number | null;
    weight_kg: number | null;
    is_warmup: boolean;
    exercises: { primary_muscle: string } | { primary_muscle: string }[] | null;
  };
  const weekSetRows = (weekSets ?? []) as WeekSetRow[];

  const byMuscle = new Map<string, SetInput[]>();
  for (const s of weekSetRows) {
    const ex = Array.isArray(s.exercises) ? s.exercises[0] : s.exercises;
    const muscle = ex?.primary_muscle ?? "otro";
    const arr = byMuscle.get(muscle) ?? [];
    arr.push({ reps: s.reps ?? 0, weightKg: s.weight_kg ?? 0, isWarmup: s.is_warmup });
    byMuscle.set(muscle, arr);
  }
  const muscleSets = effectiveSetsByMuscle(
    [...byMuscle.entries()].map(([muscle, setsArr]) => ({ muscle, sets: setsArr })),
  );
  const weekTonnage = totalTonnage(weekSetRows.map((s) => ({
    reps: s.reps ?? 0,
    weightKg: s.weight_kg ?? 0,
    isWarmup: s.is_warmup,
  })));

  // Series de las sesiones completadas recientes (para historial: nº y tonnage)
  const completedIds = completed.map((s) => s.id);
  let completedSetsBySession = new Map<string, { count: number; tonnage: number }>();
  if (completedIds.length > 0) {
    const { data: histSets } = await supabase
      .from("session_sets")
      .select("session_id, reps, weight_kg, is_warmup")
      .in("session_id", completedIds);
    const agg = new Map<string, { count: number; tonnage: number }>();
    for (const s of (histSets ?? []) as { session_id: string; reps: number | null; weight_kg: number | null; is_warmup: boolean }[]) {
      const cur = agg.get(s.session_id) ?? { count: 0, tonnage: 0 };
      if (!s.is_warmup) {
        cur.count += 1;
        cur.tonnage += (s.reps ?? 0) * (s.weight_kg ?? 0);
      }
      agg.set(s.session_id, cur);
    }
    completedSetsBySession = agg;
  }

  const loggedSets: LoggedSet[] = sets.map((s) => ({
    id: s.id,
    exercise_id: s.exercise_id,
    exercise_name: s.exercises?.name ?? "—",
    set_number: s.set_number,
    reps: s.reps,
    weight_kg: s.weight_kg,
    rir: s.rir,
    is_warmup: s.is_warmup,
  }));

  const exerciseLites = library.map((e) => ({
    id: e.id,
    name: e.name,
    primary_muscle: e.primary_muscle,
    equipment: e.equipment,
  }));

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Training Center</h1>
        <p className="mt-0.5 text-xs text-ash">
          {library.length} ejercicios en biblioteca · volumen semanal calculado sobre series efectivas
        </p>
      </header>

      {/* Volumen semanal */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Tonnage 7 días" value={(weekTonnage / 1000).toFixed(1)} unit="t" icon={<Activity className="size-4" aria-hidden />} />
        <StatTile label="Series efectivas 7d" value={String(Object.values(muscleSets).reduce((a, b) => a + b, 0))} icon={<Dumbbell className="size-4" aria-hidden />} />
        <StatTile label="Sesiones completadas" value={String(completed.length)} icon={<TrendingUp className="size-4" aria-hidden />} />
        <StatTile label="Granges musculares" value={String(Object.keys(muscleSets).length)} />
      </section>

      {/* Series por grupo muscular (últimos 7 días) */}
      {Object.keys(muscleSets).length > 0 && (
        <Card>
          <CardHeader title="Series efectivas por grupo muscular (7 días)" subtitle="Referencia orientativa: ≥6 mantenimiento · >10 crecimiento. No es una prescripción." />
          <CardBody>
            <div className="flex flex-wrap gap-2">
              {Object.entries(muscleSets)
                .sort((a, b) => b[1] - a[1])
                .map(([muscle, count]) => (
                  <div key={muscle} className="rounded-lg border border-edge bg-carbon px-3 py-2">
                    <p className="text-[10px] tracking-wide text-dim uppercase">{muscle}</p>
                    <p className="tabular text-sm font-semibold">{count} series</p>
                  </div>
                ))}
            </div>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sesión activa / iniciar */}
        <Card>
          <CardHeader title="Sesión" subtitle={activeSession ? "Registro rápido de series" : "Sin sesión activa"} />
          <CardBody>
            <SessionLogger
              sessionId={activeSession?.id ?? null}
              sets={loggedSets}
              exercises={exerciseLites}
            />
          </CardBody>
        </Card>

        {/* Historial reciente */}
        <Card>
          <CardHeader title="Historial reciente" subtitle={`${completed.length} sesiones completadas`} />
          <CardBody>
            {completed.length === 0 ? (
              <EmptyState title="Sin sesiones completadas" description="Inicia una sesión y registra series; aquí verás tu historial." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-edge text-left text-[11px] tracking-wider text-dim uppercase">
                      <th className="px-2 py-2">Fecha</th>
                      <th className="px-2 py-2">Duración</th>
                      <th className="px-2 py-2">Series</th>
                      <th className="px-2 py-2">Tonnage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {completed.map((s) => {
                      const agg = completedSetsBySession.get(s.id) ?? { count: 0, tonnage: 0 };
                      return (
                        <tr key={s.id} className="border-b border-edge/40 last:border-0">
                          <td className="px-2 py-2 tabular text-ash">{s.session_date}</td>
                          <td className="px-2 py-2 tabular">{s.duration_min != null ? `${s.duration_min} min` : "—"}</td>
                          <td className="px-2 py-2 tabular">{agg.count}</td>
                          <td className="px-2 py-2 tabular">{(agg.tonnage / 1000).toFixed(1)} t</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Biblioteca */}
      <Card>
        <CardHeader title="Biblioteca de ejercicios" subtitle="Global (solo lectura) + personalizados. Incluye técnica y variantes." />
        <CardBody>
          <ExerciseLibrary exercises={library} />
        </CardBody>
      </Card>
    </div>
  );
}