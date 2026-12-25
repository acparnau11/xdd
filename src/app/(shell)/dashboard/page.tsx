import Link from "next/link";
import { getServerClient } from "@/lib/supabase/server";
import { movingAverage } from "@/lib/calculations/nutrition";
import { StatTile } from "@/components/ui/stat";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { WeightChart, type WeightPoint } from "@/components/dashboard/weight-chart";
import { NAV_ITEMS } from "@/components/shell/nav-config";
import { Scale, TrendingUp, Target, CalendarDays } from "lucide-react";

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

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            {p?.display_name ? `Hola, ${p.display_name}` : "Dashboard"}
          </h1>
          <p className="mt-0.5 text-xs text-ash">
            Tu centro de control. Los datos que ves provienen de tus registros reales.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-ash">
          <CalendarDays className="size-4 text-gold-dim" aria-hidden />
          {new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}
        </div>
      </header>

      {/* Métricas de peso */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Peso actual"
          value={current !== null ? current.toFixed(2) : "—"}
          unit="kg"
          icon={<Scale className="size-4" aria-hidden />}
        />
        <StatTile
          label="Media 7 días"
          value={ma7 !== null ? ma7.toFixed(2) : "—"}
          unit="kg"
        />
        <StatTile
          label="Cambio semanal"
          value={weeklyDeltaPct !== null ? `${weeklyDeltaPct >= 0 ? "+" : ""}${weeklyDeltaPct.toFixed(2)}` : "—"}
          unit="%"
          delta={weeklyDeltaPct}
          deltaGoodWhenUp={p?.target_weight_kg !== null && p?.target_weight_kg !== undefined ? (p.current_weight_kg ?? 0) >= (p.target_weight_kg ?? 0) : true}
        />
        <StatTile
          label="Perfil completado"
          value={completion}
          unit="%"
          icon={<Target className="size-4" aria-hidden />}
        />
      </section>

      {/* Gráfico de peso */}
      <Card>
        <CardHeader
          title="Evolución de peso"
          subtitle={weightSeries.length > 0 ? `${weightSeries.length} registros · línea azul: media móvil 7 días` : undefined}
          action={
            <Link href="/physique" className="text-xs text-gold underline underline-offset-4 hover:text-gold-bright">
              Registrar
            </Link>
          }
        />
        <CardBody>
          {chartData.length > 1 ? (
            <WeightChart data={chartData} />
          ) : (
            <EmptyState
              title={chartData.length === 0 ? "Sin registros de peso todavía" : "Necesitas al menos 2 registros"}
              description="Cuando registres tu peso, aquí verás la evolución con media móvil de 7 días."
              action={
                <Link href="/physique" className="text-xs text-gold underline underline-offset-4">
                  Ir al módulo Físico
                </Link>
              }
            />
          )}
        </CardBody>
      </Card>

      {/* Accesos rápidos */}
      <section>
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-ash uppercase">
          Módulos
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const implemented = item.phase === 1;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-3 rounded-xl border border-edge bg-graphite/70 p-3 transition-colors hover:border-gold-dim"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-steel group-hover:bg-gold/10">
                  <Icon className="size-4 text-ash group-hover:text-gold" aria-hidden />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.label}</p>
                  <p className="text-[10px] text-dim">
                    {implemented ? "Activo" : `Fase ${item.phase} · en desarrollo`}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {completion < 100 && (
        <p className="text-xs text-dim">
          Completa tu{" "}
          <Link href="/settings" className="text-gold underline underline-offset-4">
            perfil deportivo
          </Link>{" "}
          para desbloquear cálculos personalizados (TMB, TDEE, macros objetivo).
        </p>
      )}
    </div>
  );
}