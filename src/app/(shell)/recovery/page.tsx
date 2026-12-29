import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { StatTile } from "@/components/ui/stat";
import { SleepForm, RecoveryForm } from "@/components/recovery/forms";
import { RecoveryTrendChart, type RecoveryTrendPoint } from "@/components/recovery/trend-chart";
import { calculateRecoveryScore, DEFAULT_RECOVERY_WEIGHTS } from "@/lib/calculations/recovery";
import { Moon, HeartPulse, Activity } from "lucide-react";

export const metadata = { title: "Recuperación" };

interface SleepRow {
  sleep_date: string;
  duration_hours: number | null;
  quality: number | null;
}
interface RecoveryRow {
  recovery_date: string;
  resting_hr: number | null;
  hrv_ms: number | null;
  fatigue: number | null;
  stress: number | null;
  soreness: number | null;
  motivation: number | null;
  perceived_recovery: number | null;
  performance: number | null;
}

export default async function RecoveryPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const since = new Date();
  since.setDate(since.getDate() - 30);
  const sinceStr = since.toISOString().slice(0, 10);

  const [{ data: sleepRows }, { data: recoveryRows }] = await Promise.all([
    supabase
      .from("sleep_logs")
      .select("sleep_date, duration_hours, quality")
      .eq("user_id", user.id)
      .gte("sleep_date", sinceStr)
      .order("sleep_date"),
    supabase
      .from("recovery_logs")
      .select(
        "recovery_date, resting_hr, hrv_ms, fatigue, stress, soreness, motivation, perceived_recovery, performance",
      )
      .eq("user_id", user.id)
      .gte("recovery_date", sinceStr)
      .order("recovery_date"),
  ]);

  const sleeps = (sleepRows ?? []) as SleepRow[];
  const recoveries = (recoveryRows ?? []) as RecoveryRow[];

  // Línea base HRV: media de los últimos 30 días con dato (transparente)
  const hrvValues = recoveries.map((r) => r.hrv_ms).filter((v): v is number => v != null && v > 0);
  const hrvBaseline =
    hrvValues.length >= 3
      ? hrvValues.reduce((a, b) => a + b, 0) / hrvValues.length
      : undefined;

  const today = new Date().toISOString().slice(0, 10);
  const todaySleep = sleeps.find((s) => s.sleep_date === today);
  const todayRecovery = recoveries.find((r) => r.recovery_date === today);

  const scoreResult = calculateRecoveryScore(
    {
      sleepHours: todaySleep?.duration_hours ?? undefined,
      sleepQuality: todaySleep?.quality ?? undefined,
      hrvMs: todayRecovery?.hrv_ms ?? undefined,
      fatigue: todayRecovery?.fatigue ?? undefined,
      soreness: todayRecovery?.soreness ?? undefined,
      stress: todayRecovery?.stress ?? undefined,
    },
    DEFAULT_RECOVERY_WEIGHTS,
    hrvBaseline,
  );

  // Tendencia 14 días
  const trend: RecoveryTrendPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const sl = sleeps.find((s) => s.sleep_date === dateStr);
    trend.push({ date: dateStr, sleepHours: sl?.duration_hours ?? null, score: null });
  }
  // Scores por día (para la línea): calcular por cada fecha con datos
  const scoresByDate = new Map<string, number>();
  for (const r of recoveries) {
    const sl = sleeps.find((s) => s.sleep_date === r.recovery_date);
    const res = calculateRecoveryScore(
      {
        sleepHours: sl?.duration_hours ?? undefined,
        sleepQuality: sl?.quality ?? undefined,
        hrvMs: r.hrv_ms ?? undefined,
        fatigue: r.fatigue ?? undefined,
        soreness: r.soreness ?? undefined,
        stress: r.stress ?? undefined,
      },
      DEFAULT_RECOVERY_WEIGHTS,
      hrvBaseline,
    );
    scoresByDate.set(r.recovery_date, res.score);
  }
  for (const point of trend) {
    point.score = scoresByDate.get(point.date) ?? null;
  }

  const hasTodayData = todaySleep || todayRecovery;
  const sleepAvg =
    sleeps.length > 0
      ? sleeps.reduce((a, s) => a + (s.duration_hours ?? 0), 0) / sleeps.filter((s) => s.duration_hours != null).length
      : null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Recovery Center</h1>
        <p className="mt-0.5 text-xs text-ash">
          El score de recuperación es un indicador transparente y configurable — no es un
          diagnóstico médico ni autoriza automáticamente a entrenar intenso.
        </p>
      </header>

      {/* Score de hoy */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Score recuperación hoy"
          value={hasTodayData ? scoreResult.score : "—"}
          unit={hasTodayData ? "/100" : undefined}
          icon={<Activity className="size-4" aria-hidden />}
        />
        <StatTile
          label="Sueño medio 30d"
          value={sleepAvg !== null ? sleepAvg.toFixed(1) : "—"}
          unit="h"
          icon={<Moon className="size-4" aria-hidden />}
        />
        <StatTile
          label="Base HRV (media 30d)"
          value={hrvBaseline ? hrvBaseline.toFixed(0) : "—"}
          unit="ms"
          icon={<HeartPulse className="size-4" aria-hidden />}
        />
        <StatTile label="Noches registradas (30d)" value={String(sleeps.length)} />
      </section>

      {scoreResult.incomplete && hasTodayData && (
        <p className="rounded-lg border border-warn/30 bg-warn/5 px-3 py-2 text-xs text-warn">
          Score calculado con componentes parciales: faltan métricas de hoy (se renormalizan
          los pesos disponibles). Registra sueño, HRV, fatiga, estrés y agujas para el score completo.
        </p>
      )}

      {/* Desglose transparente del score */}
      {scoreResult.components.length > 0 && (
        <Card>
          <CardHeader
            title="Composición del score de hoy"
            subtitle="Cada componente normalizado 0-1 y ponderado. Pesos editables en Ajustes (próximamente)."
          />
          <CardBody>
            <div className="flex flex-col gap-2">
              {scoreResult.components.map((c) => (
                <div key={c.name} className="flex items-center gap-3">
                  <span className="w-40 shrink-0 text-xs text-ash">{c.name}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-steel">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${Math.round(c.normalized * 100)}%` }}
                    />
                  </div>
                  <span className="tabular w-16 shrink-0 text-right text-xs text-ash">
                    {(c.normalized * 100).toFixed(0)}% × {c.weight}
                  </span>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Tendencia */}
      <Card>
        <CardHeader title="Tendencia 30 días" subtitle="Barras: horas de sueño · Línea: score de recuperación" />
        <CardBody>
          {trend.some((t) => t.sleepHours !== null || t.score !== null) ? (
            <RecoveryTrendChart data={trend} />
          ) : (
            <EmptyState title="Sin datos todavía" description="Registra sueño y recuperación para ver la tendencia y la acumulación de fatiga." />
          )}
        </CardBody>
      </Card>

      {/* Formularios */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Sueño de hoy" subtitle={today} />
          <CardBody>
            <SleepForm />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Recuperación de hoy" subtitle="Escalas 1-5: 1 = óptimo/bajo, 5 = alto/malo" />
          <CardBody>
            <RecoveryForm />
          </CardBody>
        </Card>
      </div>
    </div>
  );
}