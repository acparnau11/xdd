import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { WeightForm, MeasurementsForm } from "@/components/physique/forms";
import { PhotoGallery } from "@/components/physique/photo-gallery";
import type { PhotoRow } from "@/app/(shell)/physique/photo-actions";
import { WeightChart, type WeightPoint } from "@/components/dashboard/weight-chart";
import { movingAverage } from "@/lib/calculations/nutrition";

export const metadata = { title: "Físico" };

export default async function PhysiquePage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: weights }, { data: measurements }, { data: photos }] = await Promise.all([
    supabase
      .from("weight_logs")
      .select("logged_at, weight_kg, note")
      .eq("user_id", user.id)
      .order("logged_at", { ascending: false })
      .limit(180),
    supabase
      .from("measurements")
      .select("*")
      .eq("user_id", user.id)
      .order("measured_at", { ascending: false })
      .limit(30),
    supabase
      .from("photos")
      .select("id, taken_at, category, storage_path, note")
      .eq("user_id", user.id)
      .order("taken_at", { ascending: false })
      .limit(60),
  ]);

  const series = (weights ?? [])
    .map((w: { logged_at: string; weight_kg: number }) => ({
      date: w.logged_at,
      value: Number(w.weight_kg),
    }))
    .reverse();
  const ma = movingAverage(series, 7);
  const chartData: WeightPoint[] = series.map((w, i) => ({
    date: w.date,
    weight: w.value,
    ma7: ma[i]?.value ?? null,
  }));

  const latestMeasurements = (measurements ?? [])[0] as Record<string, unknown> | undefined;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Physique Tracker</h1>
        <p className="mt-0.5 text-xs text-ash">
          Peso y perímetros objetivos. Las valoraciones estéticas son subjetivas y se
          marcarán como tales; nunca se inventan mediciones.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Registrar peso" subtitle="Un registro por día; si repites fecha, se sobrescribe." />
          <CardBody>
            <WeightForm />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Evolución de peso" subtitle={series.length > 0 ? `${series.length} registros` : undefined} />
          <CardBody>
            {chartData.length > 1 ? (
              <WeightChart data={chartData} />
            ) : (
              <EmptyState title="Sin datos suficientes" description="Registra tu peso al menos 2 días para ver la evolución con media móvil de 7 días." />
            )}
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Registrar perímetros" subtitle="Medidas en cm. Rellena solo lo que hayas medido." />
        <CardBody>
          <MeasurementsForm />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Fotografías de progreso"
          subtitle="Bucket privado 'photos' (solo tú). Selecciona dos fotos para compararlas lado a lado; las URLs firmadas duran 1 hora."
        />
        <CardBody>
          <PhotoGallery photos={(photos ?? []) as PhotoRow[]} />
        </CardBody>
      </Card>

      {latestMeasurements && (
        <Card>
          <CardHeader title="Últimos perímetros registrados" subtitle={`Fecha: ${String(latestMeasurements.measured_at)}`} />
          <CardBody>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {Object.entries(latestMeasurements)
                .filter(([k]) => k.endsWith("_cm"))
                .map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-edge bg-carbon px-3 py-2">
                    <p className="text-[10px] tracking-wide text-dim uppercase">{k.replace(/_cm$/, "")}</p>
                    <p className="tabular text-sm font-semibold">{String(v)} cm</p>
                  </div>
                ))}
            </div>
          </CardBody>
        </Card>
      )}

      {(weights ?? []).length > 0 && (
        <Card>
          <CardHeader title="Histórico de peso" subtitle={`${(weights ?? []).length} registros`} />
          <CardBody className="overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-left text-[11px] tracking-wider text-dim uppercase">
                  <th className="px-4 py-2">Fecha</th>
                  <th className="px-4 py-2">Peso (kg)</th>
                  <th className="px-4 py-2">Nota</th>
                </tr>
              </thead>
              <tbody>
                {(weights as { logged_at: string; weight_kg: number; note: string | null }[]).slice(0, 30).map((w) => (
                  <tr key={w.logged_at} className="border-b border-edge/40 last:border-0">
                    <td className="px-4 py-2 tabular text-ash">{w.logged_at}</td>
                    <td className="px-4 py-2 tabular font-medium">{Number(w.weight_kg).toFixed(2)}</td>
                    <td className="px-4 py-2 text-xs text-dim">{w.note ?? ""}</td>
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