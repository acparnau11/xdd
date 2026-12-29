import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { GenerateReportForm, AiWeeklyReviewForm, AcceptanceButtons } from "@/components/reports/report-forms";
import { ExportCard } from "@/components/reports/export-card";
import { isAiConfigured } from "@/lib/ai/config";
import type { ReportContent } from "@/lib/reports/aggregate";

export const metadata = { title: "Informes" };

interface ReportRow {
  id: string;
  period_type: string;
  period_start: string;
  period_end: string;
  content: ReportContent;
  generated_by: string;
  accepted: boolean | null;
  created_at: string;
}

export default async function ReportsPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: reports } = await supabase
    .from("reports")
    .select("id, period_type, period_start, period_end, content, generated_by, accepted, created_at")
    .eq("user_id", user.id)
    .order("period_start", { ascending: false })
    .limit(50);

  const rows = (reports ?? []) as ReportRow[];

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Reports & Statistics</h1>
        <p className="mt-0.5 text-xs text-ash">
          Cada informe distingue niveles: hechos medidos, tendencias estadísticas,
          hipótesis y recomendaciones. Los datos insuficientes se señalan como tales.
        </p>
      </header>

      <Card>
        <CardHeader title="Generar informe" subtitle="Agrega todos los módulos del periodo seleccionado" />
        <CardBody>
          <GenerateReportForm />
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Revisión semanal IA"
          subtitle={
            isAiConfigured()
              ? "Hipótesis, recomendaciones y huecos de datos generados por el modelo sobre los últimos 7 días"
              : "Requiere configurar la IA en el servidor (AI_PROVIDER, AI_MODEL, ANTHROPIC_API_KEY)"
          }
        />
        <CardBody>
          {isAiConfigured() ? (
            <AiWeeklyReviewForm />
          ) : (
            <p className="text-xs text-dim">
              La IA no está configurada: edita <code className="rounded bg-carbon px-1.5 py-0.5 text-bone">.env.local</code>{" "}
              con las variables de arriba y reinicia el servidor. La app nunca simula una revisión de IA.
            </p>
          )}
        </CardBody>
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          title="Sin informes todavía"
          description="Genera tu primer informe semanal o mensual con el formulario de arriba."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((r) => (
            <ReportCard key={r.id} report={r} />
          ))}
        </div>
      )}

      <ExportCard />
    </div>
  );
}

function SectionList({
  title,
  items,
  tone,
  badge,
}: {
  title: string;
  items: string[];
  tone: "accent" | "ok" | "warn" | "bad" | "info" | "neutral";
  badge: string;
}) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-dim uppercase">
        {title}
      </p>
      <ul className="flex flex-col gap-1">
        {items.map((item, i) => (
          <li key={i} className="rounded-lg border border-edge bg-carbon/60 px-3 py-2 text-xs text-ash">
            <Badge tone={tone} className="mr-2">
              {badge}
            </Badge>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReportCard({ report }: { report: ReportRow }) {
  const c = report.content;
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            Informe {report.period_start} → {report.period_end}
            {report.accepted === true && <Badge tone="ok">aceptado</Badge>}
            {report.accepted === false && <Badge tone="bad">rechazado</Badge>}
            {report.accepted === null && <Badge tone="neutral">pendiente de revisión</Badge>}
          </span>
        }
        subtitle={`Generado: ${report.created_at.slice(0, 10)} · tipo: ${report.period_type} · por: ${report.generated_by}`}
        action={<AcceptanceButtons id={report.id} accepted={report.accepted} />}
      />
      <CardBody className="flex flex-col gap-4">
        <SectionList title="Hechos medidos" items={c.measured_facts} tone="accent" badge="hecho" />
        <SectionList title="Tendencias estadísticas" items={c.trends} tone="info" badge="tendencia" />
        <SectionList title="Hipótesis (posibles causas)" items={c.hypotheses} tone="warn" badge="hipótesis" />
        <SectionList title="Aspectos a revisar / objetivos" items={c.recommendations} tone="bad" badge="revisar" />
        <SectionList title="Datos insuficientes" items={c.data_gaps} tone="neutral" badge="hueco" />
      </CardBody>
    </Card>
  );
}