import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { StatTile } from "@/components/ui/stat";
import { Badge } from "@/components/ui/badge";
import { LabResultForm, BloodPressureForm } from "@/components/health/forms";
import { LabTrendChart, type LabPoint } from "@/components/health/lab-trend-chart";
import Link from "next/link";
import { Stethoscope, HeartPulse } from "lucide-react";

export const metadata = { title: "Salud" };

interface SearchParams {
  [key: string]: string | string[] | undefined;
}

interface LabRow {
  tested_at: string;
  category: string;
  parameter: string;
  value: number | null;
  unit: string | null;
  ref_low: number | null;
  ref_high: number | null;
  lab: string | null;
  note: string | null;
}

interface BpRow {
  measured_at: string;
  systolic: number | null;
  diastolic: number | null;
  heart_rate: number | null;
}

export default async function HealthPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const selectedParam = typeof params.param === "string" ? params.param : null;

  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: labRows }, { data: bpRows }] = await Promise.all([
    supabase
      .from("lab_results")
      .select("tested_at, category, parameter, value, unit, ref_low, ref_high, lab, note")
      .eq("user_id", user.id)
      .order("tested_at", { ascending: false })
      .limit(500),
    supabase
      .from("blood_pressure_logs")
      .select("measured_at, systolic, diastolic, heart_rate")
      .eq("user_id", user.id)
      .order("measured_at", { ascending: false })
      .limit(60),
  ]);

  const labs = (labRows ?? []) as LabRow[];
  const bp = (bpRows ?? []) as BpRow[];

  // Último valor por parámetro + flags de rango (datos del propio laboratorio,
  // no interpretación clínica)
  const latestByParam = new Map<
    string,
    { row: LabRow; outOfRange: boolean; history: LabPoint[] }
  >();
  for (const row of labs) {
    if (!latestByParam.has(row.parameter)) {
      const history = labs
        .filter((l) => l.parameter === row.parameter)
        .sort((a, b) => a.tested_at.localeCompare(b.tested_at))
        .map((l) => ({ date: l.tested_at, value: l.value ?? 0 }));
      const outOfRange =
        row.value != null &&
        ((row.ref_low != null && row.value < row.ref_low) ||
          (row.ref_high != null && row.value > row.ref_high));
      latestByParam.set(row.parameter, { row, outOfRange, history });
    }
  }

  const selected = selectedParam ? latestByParam.get(selectedParam) : undefined;
  const latestBp = bp[0];
  const outOfRangeCount = [...latestByParam.values()].filter((v) => v.outOfRange).length;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Health Analytics</h1>
        <p className="mt-0.5 text-xs text-ash">
          Datos privados. Los flags de rango comparan contra las referencias de tu
          laboratorio — <strong className="text-bone">no son diagnóstico</strong>. Ante valores
          fuera de rango, consulta a tu médico.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Parámetros registrados" value={String(latestByParam.size)} icon={<Stethoscope className="size-4" aria-hidden />} />
        <StatTile
          label="Fuera de referencia (último)"
          value={outOfRangeCount}
          icon={<HeartPulse className="size-4" aria-hidden />}
        />
        <StatTile
          label="Última PA"
          value={latestBp && latestBp.systolic != null ? `${latestBp.systolic}/${latestBp.diastolic}` : "—"}
          unit="mmHg"
        />
        <StatTile label="Tomas de PA" value={String(bp.length)} />
      </section>

      {/* Último valor por parámetro */}
      <Card>
        <CardHeader title="Último valor por parámetro" subtitle="Clic en un parámetro para ver su evolución" />
        <CardBody>
          {latestByParam.size === 0 ? (
            <EmptyState title="Sin analíticas registradas" description="Añade resultados de laboratorio con su unidad y rango de referencia para ver el histórico." />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[...latestByParam.entries()].map(([param, { row, outOfRange }]) => (
                <Link
                  key={param}
                  href={`/health?param=${encodeURIComponent(param)}`}
                  className="rounded-lg border border-edge bg-carbon/60 p-3 transition-colors hover:border-accent-dim"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{param}</p>
                    {outOfRange ? <Badge tone="bad">fuera de rango</Badge> : <Badge tone="ok">en rango</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-ash">
                    {row.category} · {row.tested_at}
                  </p>
                  <p className="tabular mt-1 text-lg font-semibold">
                    {row.value ?? "—"} <span className="text-xs font-normal text-ash">{row.unit ?? ""}</span>
                  </p>
                  {(row.ref_low != null || row.ref_high != null) && (
                    <p className="text-[11px] text-dim">
                      Ref: {row.ref_low ?? "—"} – {row.ref_high ?? "—"}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Tendencia del parámetro seleccionado */}
      {selected && (
        <Card>
          <CardHeader
            title={`Evolución: ${selected.row.parameter}`}
            subtitle={selected.history.length > 1 ? `${selected.history.length} mediciones · banda verde = rango de referencia` : "Necesitas más de una medición para ver tendencia"}
            action={
              <Link href="/health" className="text-xs text-accent underline underline-offset-4">
                limpiar
              </Link>
            }
          />
          <CardBody>
            {selected.history.length > 1 ? (
              <LabTrendChart
                data={selected.history}
                refLow={selected.row.ref_low}
                refHigh={selected.row.ref_high}
                unit={selected.row.unit}
              />
            ) : (
              <p className="text-xs text-dim">Sin tendencia suficiente.</p>
            )}
          </CardBody>
        </Card>
      )}

      {/* Formularios */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Nueva analítica" />
          <CardBody>
            <LabResultForm />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Presión arterial" subtitle="Últimas tomas" />
          <CardBody className="flex flex-col gap-4">
            <BloodPressureForm />
            {bp.length > 0 && (
              <div className="max-h-48 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-edge text-left text-[11px] tracking-wider text-dim uppercase">
                      <th className="px-2 py-1.5">Fecha</th>
                      <th className="px-2 py-1.5">PA</th>
                      <th className="px-2 py-1.5">FC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bp.slice(0, 20).map((r, i) => (
                      <tr key={i} className="border-b border-edge/40 last:border-0">
                        <td className="px-2 py-1.5 tabular text-ash">{r.measured_at.slice(0, 16).replace("T", " ")}</td>
                        <td className="px-2 py-1.5 tabular">{r.systolic ?? "—"}/{r.diastolic ?? "—"}</td>
                        <td className="px-2 py-1.5 tabular">{r.heart_rate ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}