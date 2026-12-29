import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { CreateReminderForm, ReminderActions } from "@/components/reminders/forms";
import {
  KIND_LABELS,
  parseSchedule,
  scheduleToText,
  isDueOn,
  nextDueDate,
  toDateString,
  type ReminderKind,
} from "@/lib/reminders/schedule";
import { BellRing } from "lucide-react";

export const metadata = { title: "Recordatorios" };

interface ReminderRow {
  id: string;
  kind: string;
  schedule: unknown;
  enabled: boolean;
  created_at: string;
}

export default async function RemindersPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("reminders")
    .select("id, kind, schedule, enabled, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = (data ?? []) as ReminderRow[];
  const now = new Date();
  const todayStr = toDateString(now);

  // Vencimiento HOY (solo reminders activados) — cálculo honesto con el núcleo puro
  const dueToday = rows.filter((r) => {
    if (!r.enabled) return false;
    const s = parseSchedule(r.schedule);
    const anchor = new Date(r.created_at);
    return isDueOn(s, now, anchor);
  });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Recordatorios</h1>
        <p className="mt-0.5 text-xs text-ash">
          Automatizaciones de seguimiento: la app calcula qué toca hoy con tus
          horarios. Sin push del sistema (requeriría claves VAPID del usuario).
        </p>
      </header>

      {dueToday.length > 0 && (
        <Card className="border-accent/30">
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <BellRing className="size-4 text-accent" aria-hidden /> Toca hoy ({dueToday.length})
              </span>
            }
            subtitle={now.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}
          />
          <CardBody className="flex flex-wrap gap-2">
            {dueToday.map((r) => (
              <Badge key={r.id} tone="accent">
                {KIND_LABELS[r.kind as ReminderKind] ?? r.kind}
              </Badge>
            ))}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="Nuevo recordatorio" subtitle="Tipo, días de la semana, horarios y cadencia opcional" />
        <CardBody>
          <CreateReminderForm />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Mis recordatorios" subtitle={`${rows.length} configurados · ${rows.filter((r) => r.enabled).length} activos`} />
        <CardBody>
          {rows.length === 0 ? (
            <EmptyState
              title="Sin recordatorios"
              description="Crea el primero arriba: p. ej. peso los lunes y viernes a las 08:00."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {rows.map((r) => {
                const s = parseSchedule(r.schedule);
                const anchor = new Date(r.created_at);
                const next = r.enabled ? nextDueDate(s, now, anchor) : null;
                const isDue = dueToday.some((d) => d.id === r.id);
                return (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-edge bg-carbon/60 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-medium">
                        {KIND_LABELS[r.kind as ReminderKind] ?? r.kind}
                        {isDue && <Badge tone="accent">hoy</Badge>}
                        {!r.enabled && <Badge tone="neutral">pausado</Badge>}
                      </p>
                      <p className="text-xs text-ash">
                        {scheduleToText(s)}
                        {next && r.enabled && <span className="text-dim"> · próxima: {next === todayStr ? "hoy" : next}</span>}
                      </p>
                    </div>
                    <ReminderActions id={r.id} enabled={r.enabled} />
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}