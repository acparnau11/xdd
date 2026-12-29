import Link from "next/link";
import { getServerClient } from "@/lib/supabase/server";
import { movingAverage } from "@/lib/calculations/nutrition";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { WeightChart, type WeightPoint } from "@/components/dashboard/weight-chart";
import { NAV_ITEMS } from "@/components/shell/nav-config";
import { cn } from "@/lib/cn";

export const metadata = { title: "Dashboard" };

interface ProfileRow {
  display_name: string | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  target_weight_kg: number | null;
  sex: string | null;
  birth_date: string | null;
  training_years: number | null;
  activity_level: string | null;
}

export default async function DashboardPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null; // el layout redirige; esto cubre el race

  const [{ data: profile }, { data: weights }] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("weight_logs")
      .select("logged_at, weight_kg")
      .eq("user_id", user.id)
      .order("logged_at", { ascending: false })
      .limit(90),
  ]);

  const p = (profile ?? null) as ProfileRow | null;
  const weightSeries = (weights ?? [])
    .map((w: { logged_at: string; weight_kg: number }) => ({
      date: w.logged_at,
      value: Number(w.weight_kg),
    }))
    .reverse(); // ascending

  const current = weightSeries.length > 0 ? weightSeries[weightSeries.length - 1].value : null;
  const ma = movingAverage(weightSeries, 7);
  const ma7 = ma.length > 0 ? ma[ma.length - 1].value : null;

  // Delta vs ~7 días atrás
  let weeklyDeltaPct: number | null = null;
  if (weightSeries.length >= 2) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const older = weightSeries.filter((w) => new Date(w.date) < cutoff);
    const base = older.length > 0 ? older[older.length - 1].value : weightSeries[0].value;
    if (current !== null && base > 0) {
      weeklyDeltaPct = ((current - base) / base) * 100;
    }
  }

  const chartData: WeightPoint[] = weightSeries.map((w, i) => ({
    date: w.date,
    weight: w.value,
    ma7: ma[i]?.value ?? null,
  }));

  const profileFields = [p?.sex, p?.birth_date, p?.height_cm, p?.current_weight_kg, p?.training_years, p?.activity_level];
  const completion = Math.round((profileFields.filter((f) => f !== null && f !== undefined && f !== "").length / profileFields.length) * 100);

  const deltaGood =
    p?.target_weight_kg !== null && p?.target_weight_kg !== undefined
      ? (p.current_weight_kg ?? 0) >= (p.target_weight_kg ?? 0)
      : true;

  return (
    <div className="flex flex-col gap-4">
      {/* Cabecera editorial */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-edge pb-5">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.3em] text-accent uppercase">
            Centro de control
          </p>
          <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight lg:text-5xl">
            {p?.display_name ? p.display_name : "Dashboard"}
          </h1>
        </div>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-dim uppercase">
          {new Date().toLocaleDateString("es-ES", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
      </header>

      {/* Bento de métricas — rejilla conectada con hairlines */}
      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-edge bg-edge lg:grid-cols-4">
        <div className="bg-graphite/60 p-4 lg:p-5">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-ash uppercase">
            Peso actual
          </p>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="tabular font-display text-4xl font-bold tracking-tight lg:text-5xl">
              {current !== null ? current.toFixed(2) : "—"}
            </span>
            <span className="text-xs text-ash">kg</span>
          </p>
        </div>
        <div className="bg-graphite/60 p-4 lg:p-5">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-ash uppercase">
            Media 7 días
          </p>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="tabular font-display text-4xl font-bold tracking-tight lg:text-5xl">
              {ma7 !== null ? ma7.toFixed(2) : "—"}
            </span>
            <span className="text-xs text-ash">kg</span>
          </p>
        </div>
        <div className="bg-graphite/60 p-4 lg:p-5">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-ash uppercase">
            Cambio semanal
          </p>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span
              className={cn(
                "tabular font-display text-4xl font-bold tracking-tight lg:text-5xl",
                weeklyDeltaPct === null
                  ? "text-bone"
                  : (weeklyDeltaPct >= 0) === deltaGood
                    ? "text-ok"
                    : "text-bad",
              )}
            >
              {weeklyDeltaPct !== null
                ? `${weeklyDeltaPct >= 0 ? "+" : ""}${weeklyDeltaPct.toFixed(2)}`
                : "—"}
            </span>
            <span className="text-xs text-ash">%</span>
          </p>
        </div>
        <div className="bg-graphite/60 p-4 lg:p-5">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-ash uppercase">
            Perfil completado
          </p>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="tabular font-display text-4xl font-bold tracking-tight lg:text-5xl">
              {completion}
            </span>
            <span className="text-xs text-ash">%</span>
          </p>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-steel">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>
      </section>

      {/* Gráfico + perfil */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Evolución de peso"
            subtitle={
              weightSeries.length > 0
                ? `${weightSeries.length} registros · línea de acento: media móvil 7 días`
                : undefined
            }
            action={
              <Link
                href="/physique"
                className="text-xs font-semibold text-accent uppercase tracking-wider underline underline-offset-4 hover:text-accent-bright"
              >
                Registrar
              </Link>
            }
          />
          <CardBody>
            {chartData.length > 1 ? (
              <WeightChart data={chartData} />
            ) : (
              <EmptyState
                title={
                  chartData.length === 0
                    ? "Sin registros de peso todavía"
                    : "Necesitas al menos 2 registros"
                }
                description="Cuando registres tu peso, aquí verás la evolución con media móvil de 7 días."
                action={
                  <Link
                    href="/physique"
                    className="text-xs font-semibold text-accent uppercase tracking-wider underline underline-offset-4"
                  >
                    Ir al módulo Físico
                  </Link>
                }
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Perfil deportivo" />
          <CardBody className="p-0">
            <dl className="divide-y divide-edge/60">
              {[
                ["Sexo", p?.sex ?? null],
                ["Nacimiento", p?.birth_date ?? null],
                ["Altura", p?.height_cm ? `${p.height_cm} cm` : null],
                ["Peso objetivo", p?.target_weight_kg ? `${p.target_weight_kg} kg` : null],
                ["Años entrenando", p?.training_years != null ? String(p.training_years) : null],
                ["Actividad", p?.activity_level ?? null],
              ].map(([label, value]) => (
                <div
                  key={label as string}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <dt className="text-[10px] font-semibold tracking-[0.16em] text-dim uppercase">
                    {label}
                  </dt>
                  <dd
                    className={cn(
                      "text-sm tabular",
                      value ? "text-bone" : "text-dim italic",
                    )}
                  >
                    {value ?? "Sin dato"}
                  </dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>
      </section>

      {/* Módulos — bento conectada */}
      <section>
        <h2 className="mb-2 text-[10px] font-semibold tracking-[0.3em] text-dim uppercase">
          Módulos
        </h2>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-edge bg-edge sm:grid-cols-3 lg:grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col gap-3 bg-graphite/60 p-4 transition-colors hover:bg-steel/60"
              >
                <div className="flex items-center justify-between">
                  <Icon
                    className="size-4 text-ash transition-colors group-hover:text-accent"
                    aria-hidden
                  />
                  {item.phase > 1 && (
                    <span className="rounded-[3px] bg-steel px-1.5 py-0.5 text-[9px] text-dim">
                      F{item.phase}
                    </span>
                  )}
                </div>
                <p className="truncate text-[11px] font-semibold tracking-[0.1em] text-bone uppercase group-hover:text-accent">
                  {item.label}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {completion < 100 && (
        <p className="text-xs text-dim">
          Completa tu{" "}
          <Link
            href="/settings"
            className="font-semibold text-accent underline underline-offset-4"
          >
            perfil deportivo
          </Link>{" "}
          para desbloquear cálculos personalizados (TMB, TDEE, macros objetivo).
        </p>
      )}
    </div>
  );
}