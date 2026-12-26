import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { StatTile } from "@/components/ui/stat";
import { CardioForm } from "@/components/cardio/forms";
import { Badge } from "@/components/ui/badge";
import { HeartPulse, Footprints, Flame } from "lucide-react";

export const metadata = { title: "Cardio y actividad" };

interface CardioRow {
  cardio_date: string;
  activity: string;
  duration_min: number | null;
  distance_km: number | null;
  avg_hr: number | null;
  estimated_kcal: number | null;
}

export default async function CardioPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const since = new Date();
  since.setDate(since.getDate() - 30);
  const sinceStr = since.toISOString().slice(0, 10);

  const [{ data: cardioRows }, { data: stepsRows }] = await Promise.all([
    supabase
      .from("cardio_logs")
      .select("cardio_date, activity, duration_min, distance_km, avg_hr, estimated_kcal")
      .eq("user_id", user.id)
      .gte("cardio_date", sinceStr)
      .order("cardio_date", { ascending: false })
      .limit(200),
    supabase
      .from("steps_logs")
      .select("step_date, steps")
      .eq("user_id", user.id)
      .gte("step_date", sinceStr)
      .order("step_date", { ascending: false })
      .limit(31),
  ]);

  const cardio = (cardioRows ?? []) as CardioRow[];
  const steps = (stepsRows ?? []) as { step_date: string; steps: number }[];

  // Estadísticas 7 días
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const weekAgoStr = weekAgo.toISOString().slice(0, 10);
  const weekCardio = cardio.filter((c) => c.cardio_date >= weekAgoStr);
  const weekSteps = steps.filter((s) => s.step_date >= weekAgoStr);

  const weekDuration = weekCardio.reduce((a, c) => a + (c.duration_min ?? 0), 0);
  const weekDistance = weekCardio.reduce((a, c) => a + (c.distance_km ?? 0), 0);
  const weekKcal = weekCardio.reduce((a, c) => a + (c.estimated_kcal ?? 0), 0);
  const weekStepTotal = weekSteps.reduce((a, s) => a + s.steps, 0);

  // Totales 30d por actividad
  const byActivity = new Map<string, { sessions: number; minutes: number; km: number }>();
  for (const c of cardio) {
    const key = c.activity.trim().toLowerCase();
    const cur = byActivity.get(key) ?? { sessions: 0, minutes: 0, km: 0 };
    cur.sessions += 1;
    cur.minutes += c.duration_min ?? 0;
    cur.km += c.distance_km ?? 0;
    byActivity.set(key, cur);
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Cardio & Activity</h1>
        <p className="mt-0.5 text-xs text-ash">
          Las calorías de máquinas y dispositivos se guardan siempre como{" "}
          <strong className="text-bone">estimación</strong>, nunca como medición exacta.
        </p>
      </header>

      {/* Stats 7 días */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Cardio 7d" value={(weekDuration / 60).toFixed(1)} unit="h" icon={<HeartPulse className="size-4" aria-hidden />} />
        <StatTile label="Distancia 7d" value={weekDistance.toFixed(1)} unit="km" />
        <StatTile
          label="Kcal cardio 7d (estimado)"
          value={weekKcal > 0 ? weekKcal.toFixed(0) : "—"}
          icon={<Flame className="size-4" aria-hidden />}
        />
        <StatTile label="Pasos 7d" value={weekStepTotal > 0 ? weekStepTotal.toLocaleString("es-ES") : "—"} icon={<Footprints className="size-4" aria-hidden />} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Registrar cardio" subtitle={`Hoy: ${new Date().toLocaleDateString("es-ES")}`} />
          <CardBody>
            <CardioForm />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Resumen 30 días por actividad" />
          <CardBody>
            {byActivity.size === 0 ? (
              <EmptyState title="Sin cardio registrado" description="Registra tus sesiones para ver distribución por tipo." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-edge text-left text-[11px] tracking-wider text-dim uppercase">
                      <th className="px-2 py-2">Actividad</th>
                      <th className="px-2 py-2">Sesiones</th>
                      <th className="px-2 py-2">Minutos</th>
                      <th className="px-2 py-2">Km</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...byActivity.entries()]
                      .sort((a, b) => b[1].minutes - a[1].minutes)
                      .map(([activity, agg]) => (
                        <tr key={activity} className="border-b border-edge/40 last:border-0">
                          <td className="px-2 py-2 font-medium capitalize">{activity}</td>
                          <td className="px-2 py-2 tabular">{agg.sessions}</td>
                          <td className="px-2 py-2 tabular">{agg.minutes.toFixed(0)}</td>
                          <td className="px-2 py-2 tabular">{agg.km.toFixed(1)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Histórico reciente */}
      {cardio.length > 0 && (
        <Card>
          <CardHeader title="Sesiones recientes" subtitle={`${cardio.length} en 30 días`} />
          <CardBody className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-left text-[11px] tracking-wider text-dim uppercase">
                  <th className="px-4 py-2">Fecha</th>
                  <th className="px-4 py-2">Actividad</th>
                  <th className="px-4 py-2">Duración</th>
                  <th className="px-4 py-2">Distancia</th>
                  <th className="px-4 py-2">FC media</th>
                  <th className="px-4 py-2">Kcal</th>
                </tr>
              </thead>
              <tbody>
                {cardio.slice(0, 30).map((c, i) => (
                  <tr key={i} className="border-b border-edge/40 last:border-0">
                    <td className="px-4 py-2 tabular text-ash">{c.cardio_date}</td>
                    <td className="px-4 py-2 capitalize">{c.activity}</td>
                    <td className="px-4 py-2 tabular">{c.duration_min != null ? `${c.duration_min} min` : "—"}</td>
                    <td className="px-4 py-2 tabular">{c.distance_km != null ? `${c.distance_km} km` : "—"}</td>
                    <td className="px-4 py-2 tabular">{c.avg_hr ?? "—"}</td>
                    <td className="px-4 py-2 tabular">
                      {c.estimated_kcal != null ? (
                        <span title="Valor estimado, no medición">
                          {c.estimated_kcal.toFixed(0)} <Badge>est.</Badge>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>
      )}
    </div>
  );
}