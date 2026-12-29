import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { PhaseForm, DeletePhaseButton, type PhaseInitial } from "@/components/planner/phase-form";
import { CalendarRange } from "lucide-react";

export const metadata = { title: "Planificación anual" };

interface PhaseRow {
  id: string;
  name: string;
  phase_type: string;
  start_date: string;
  end_date: string | null;
  target_weight_kg: number | null;
  target_kcal: number | null;
  target_protein_g: number | null;
  target_carbs_g: number | null;
  target_fat_g: number | null;
  note: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  bulking: "Volumen",
  cutting: "Definición",
  maintenance: "Mantenimiento",
  comp_prep: "Comp Prep",
  deload: "Descarga",
  other: "Otro",
};

const TYPE_TONES: Record<string, "accent" | "ok" | "warn" | "info" | "neutral" | "bad"> = {
  bulking: "accent",
  cutting: "info",
  maintenance: "ok",
  comp_prep: "bad",
  deload: "warn",
  other: "neutral",
};

function monthIndex(dateStr: string): number {
  return Number(dateStr.slice(5, 7)) - 1;
}

export default async function PlannerPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: phases } = await supabase
    .from("phases")
    .select("*")
    .eq("user_id", user.id)
    .order("start_date");

  const rows = (phases ?? []) as PhaseRow[];
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentYear = new Date().getFullYear();

  // Fase actual: hoy entre inicio y fin (o fin null con inicio más reciente)
  const currentPhase =
    rows.find((p) => p.start_date <= todayStr && (p.end_date == null || p.end_date >= todayStr)) ??
    null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Planificación anual</h1>
          <p className="mt-0.5 text-xs text-ash">
            Organiza tu año por fases. El planificador no asume competiciones:
            las fases las defines y modificas tú en cualquier momento.
          </p>
        </div>
        {currentPhase && (
          <Badge tone={TYPE_TONES[currentPhase.phase_type] ?? "neutral"}>
            Fase actual: {currentPhase.name}
          </Badge>
        )}
      </header>

      {rows.length === 0 ? (
        <EmptyState
          title="Sin fases planificadas"
          description="Crea tu primera fase: volumen, definición, mantenimiento, descarga…"
        />
      ) : (
        <>
          {/* Timeline del año */}
          <Card>
            <CardHeader title={`Línea de tiempo ${currentYear}`} subtitle="Cada fila es una fase; las celdas doradas son los meses que cubre" />
            <CardBody className="overflow-x-auto">
              <div className="min-w-[560px]">
                <div className="mb-1 grid grid-cols-12 gap-0.5 text-center text-[9px] tracking-wider text-dim uppercase">
                  {["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"].map((m, i) => (
                    <div key={i}>{m}</div>
                  ))}
                </div>
                <div className="flex flex-col gap-1.5">
                  {rows.map((p) => {
                    const startM = monthIndex(p.start_date);
                    const endM = p.end_date ? monthIndex(p.end_date) : 11;
                    const spansThisYear =
                      p.start_date.slice(0, 4) <= String(currentYear) &&
                      (p.end_date == null || p.end_date.slice(0, 4) >= String(currentYear));
                    if (!spansThisYear) return null;
                    return (
                      <div key={p.id} className="grid grid-cols-12 gap-0.5">
                        {Array.from({ length: 12 }, (_, m) => (
                          <div
                            key={m}
                            className={`h-6 rounded-sm ${
                              m >= startM && m <= endM ? "bg-accent/60" : "bg-steel/40"
                            }`}
                            title={m >= startM && m <= endM ? p.name : undefined}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Lista de fases */}
          <div className="flex flex-col gap-3">
            {rows.map((p) => {
              const initial: PhaseInitial = {
                id: p.id,
                name: p.name,
                phase_type: p.phase_type,
                start_date: p.start_date,
                end_date: p.end_date ?? "",
                target_weight_kg: p.target_weight_kg,
                target_kcal: p.target_kcal,
                target_protein_g: p.target_protein_g,
                target_carbs_g: p.target_carbs_g,
                target_fat_g: p.target_fat_g,
                note: p.note,
              };
              const isCurrent =
                currentPhase?.id === p.id;
              return (
                <Card key={p.id} className={isCurrent ? "border-accent/40" : undefined}>
                  <CardHeader
                    title={
                      <span className="flex items-center gap-2">
                        {p.name}
                        {isCurrent && <Badge tone="accent">actual</Badge>}
                      </span>
                    }
                    subtitle={
                      <span className="flex flex-wrap items-center gap-2">
                        <Badge tone={TYPE_TONES[p.phase_type] ?? "neutral"}>
                          {TYPE_LABELS[p.phase_type] ?? p.phase_type}
                        </Badge>
                        {p.start_date} → {p.end_date ?? "…"}
                        {p.target_weight_kg != null && <> · {p.target_weight_kg} kg</>}
                        {p.target_kcal != null && <> · {p.target_kcal} kcal</>}
                        {p.target_protein_g != null && <> · {p.target_protein_g}P/{p.target_carbs_g ?? "—"}C/{p.target_fat_g ?? "—"}G</>}
                      </span>
                    }
                    action={<DeletePhaseButton id={p.id} name={p.name} />}
                  />
                  <CardBody>
                    <details>
                      <summary className="cursor-pointer text-xs text-accent underline underline-offset-4">
                        Editar fase
                      </summary>
                      <div className="mt-3">
                        <PhaseForm initial={initial} />
                      </div>
                    </details>
                    {p.note && <p className="mt-2 text-xs text-ash">{p.note}</p>}
                  </CardBody>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Nueva fase */}
      <Card>
        <CardHeader
          title="Nueva fase"
          subtitle={
            <span className="flex items-center gap-1">
              <CalendarRange className="size-3.5 text-accent-dim" aria-hidden /> Sin competición asumida: tú defines el plan
            </span>
          }
        />
        <CardBody>
          <PhaseForm />
        </CardBody>
      </Card>
    </div>
  );
}