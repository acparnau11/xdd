import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { JournalCalendar } from "@/components/journal/calendar";
import { JournalEntryForm } from "@/components/journal/entry-form";
import { Search } from "lucide-react";

export const metadata = { title: "Diario" };

interface SearchParams {
  [key: string]: string | string[] | undefined;
}

function isValidDate(s: string | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const dateParam = typeof params.date === "string" ? params.date : undefined;
  const selectedDate = isValidDate(dateParam) ? dateParam : today;
  const query = typeof params.q === "string" ? params.q.trim() : "";

  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Fechas del mes seleccionado para marcar el calendario
  const [y, m] = selectedDate.split("-").map(Number);
  const monthStart = `${y}-${String(m).padStart(2, "0")}-01`;
  const monthEnd = new Date(y, m, 0).toISOString().slice(0, 10);

  const [{ data: journalMonth }, { data: entry }, { data: weight }, { data: nutrition }, { data: sessions }, { data: sleep }, { data: recovery }, { data: steps }, { data: water }, { data: cardio }] =
    await Promise.all([
      supabase
        .from("journal_entries")
        .select("entry_date")
        .eq("user_id", user.id)
        .gte("entry_date", monthStart)
        .lte("entry_date", monthEnd),
      supabase
        .from("journal_entries")
        .select("entry_date, mood, physical_state, content, updated_at")
        .eq("user_id", user.id)
        .eq("entry_date", selectedDate)
        .maybeSingle(),
      supabase
        .from("weight_logs")
        .select("weight_kg")
        .eq("user_id", user.id)
        .eq("logged_at", selectedDate)
        .maybeSingle(),
      supabase
        .from("nutrition_logs")
        .select("kcal, protein_g, carbs_g, fat_g")
        .eq("user_id", user.id)
        .eq("logged_at", selectedDate),
      supabase
        .from("sessions")
        .select("id, status, session_sets(reps, weight_kg, is_warmup)")
        .eq("user_id", user.id)
        .eq("session_date", selectedDate),
      supabase
        .from("sleep_logs")
        .select("duration_hours, quality")
        .eq("user_id", user.id)
        .eq("sleep_date", selectedDate)
        .maybeSingle(),
      supabase
        .from("recovery_logs")
        .select("resting_hr, hrv_ms, fatigue, soreness")
        .eq("user_id", user.id)
        .eq("recovery_date", selectedDate)
        .maybeSingle(),
      supabase
        .from("steps_logs")
        .select("steps")
        .eq("user_id", user.id)
        .eq("step_date", selectedDate)
        .maybeSingle(),
      supabase
        .from("water_logs")
        .select("ml")
        .eq("user_id", user.id)
        .eq("water_date", selectedDate)
        .maybeSingle(),
      supabase
        .from("cardio_logs")
        .select("activity, duration_min, distance_km")
        .eq("user_id", user.id)
        .eq("cardio_date", selectedDate),
    ]);

  // Búsqueda histórica en el diario
  let searchResults: { entry_date: string; content: string | null }[] = [];
  if (query.length >= 2) {
    const { data } = await supabase
      .from("journal_entries")
      .select("entry_date, content")
      .eq("user_id", user.id)
      .ilike("content", `%${query}%`)
      .order("entry_date", { ascending: false })
      .limit(50);
    searchResults = (data ?? []) as { entry_date: string; content: string | null }[];
  }

  const markedDates = ((journalMonth ?? []) as { entry_date: string }[]).map((j) => j.entry_date);
  const nutritionRows = (nutrition ?? []) as { kcal: number; protein_g: number; carbs_g: number; fat_g: number }[];
  const kcalTotal = nutritionRows.reduce((a, r) => a + Number(r.kcal), 0);
  const proteinTotal = nutritionRows.reduce((a, r) => a + Number(r.protein_g), 0);
  const sessionRows = (sessions ?? []) as { id: string; status: string; session_sets: { reps: number | null; weight_kg: number | null; is_warmup: boolean }[] }[];
  const totalSets = sessionRows.reduce(
    (a, s) => a + s.session_sets.filter((x) => !x.is_warmup).length,
    0,
  );
  const cardioRows = (cardio ?? []) as { activity: string; duration_min: number | null; distance_km: number | null }[];
  const cardioMin = cardioRows.reduce((a, c) => a + (c.duration_min ?? 0), 0);
  const entryRow = entry as { mood: number | null; physical_state: string | null; content: string | null } | null;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Diario deportivo</h1>
          <p className="mt-0.5 text-xs text-ash">
            Día seleccionado: <strong className="text-bone">{selectedDate}</strong> · estado físico y
            ánimo son valoraciones subjetivas
          </p>
        </div>
        <form action="/journal" className="flex items-center gap-2">
          <input type="hidden" name="date" value={selectedDate} />
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dim" aria-hidden />
            <input
              name="q"
              defaultValue={query}
              placeholder="Buscar en el diario…"
              className="h-10 w-56 rounded-lg border border-edge bg-carbon pr-3 pl-9 text-sm text-bone placeholder:text-dim focus:border-gold-dim focus:outline-none"
              aria-label="Buscar en el diario"
            />
          </div>
        </form>
      </header>

      {query.length >= 2 && (
        <Card>
          <CardHeader title={`Búsqueda: "${query}"`} subtitle={`${searchResults.length} entradas`} />
          <CardBody>
            {searchResults.length === 0 ? (
              <p className="text-xs text-dim">Sin coincidencias en las observaciones.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {searchResults.map((r) => (
                  <li key={r.entry_date}>
                    <a href={`/journal?date=${r.entry_date}`} className="block rounded-lg border border-edge bg-carbon/60 p-3 hover:border-gold-dim">
                      <p className="text-xs font-medium text-gold">{r.entry_date}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-ash">{r.content}</p>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px,1fr]">
        {/* Calendario */}
        <Card className="h-fit">
          <CardBody>
            <JournalCalendar
              year={y}
              month={m - 1}
              selectedDate={selectedDate}
              markedDates={markedDates}
            />
          </CardBody>
        </Card>

        <div className="flex flex-col gap-6">
          {/* Resumen objetivo del día (datos medidos de otros módulos) */}
          <Card>
            <CardHeader title="Resumen del día" subtitle="Datos objetivos registrados en los módulos" />
            <CardBody>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <SummaryItem label="Peso" value={weight ? `${Number((weight as { weight_kg: number }).weight_kg).toFixed(2)} kg` : "—"} />
                <SummaryItem label="Kcal" value={kcalTotal > 0 ? kcalTotal.toFixed(0) : "—"} />
                <SummaryItem label="Proteína" value={proteinTotal > 0 ? `${proteinTotal.toFixed(0)} g` : "—"} />
                <SummaryItem label="Series" value={totalSets > 0 ? String(totalSets) : "—"} />
                <SummaryItem label="Sueño" value={sleep ? `${(sleep as { duration_hours: number | null }).duration_hours ?? "—"} h` : "—"} />
                <SummaryItem label="HRV" value={recovery && (recovery as { hrv_ms: number | null }).hrv_ms != null ? `${(recovery as { hrv_ms: number }).hrv_ms} ms` : "—"} />
                <SummaryItem label="Pasos" value={steps ? String((steps as { steps: number }).steps) : "—"} />
                <SummaryItem label="Agua" value={water ? `${((water as { ml: number }).ml / 1000).toFixed(1)} L` : "—"} />
                <SummaryItem label="Cardio" value={cardioMin > 0 ? `${cardioMin.toFixed(0)} min` : "—"} />
                <SummaryItem label="Sesiones" value={sessionRows.length > 0 ? String(sessionRows.length) : "—"} />
              </div>
              {cardioRows.length > 0 && (
                <p className="mt-3 text-[11px] text-dim">
                  Cardio: {cardioRows.map((c) => `${c.activity}${c.distance_km ? ` (${c.distance_km} km)` : ""}${c.duration_min ? ` (${c.duration_min} min)` : ""}`).join(" · ")}
                </p>
              )}
            </CardBody>
          </Card>

          {/* Entrada del diario */}
          <Card>
            <CardHeader title="Entrada del día" subtitle="Observaciones subjetivas" />
            <CardBody>
              <JournalEntryForm
                entryDate={selectedDate}
                initialMood={entryRow?.mood ?? null}
                initialPhysicalState={entryRow?.physical_state ?? null}
                initialContent={entryRow?.content ?? null}
              />
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-edge bg-carbon px-3 py-2">
      <p className="text-[10px] tracking-wide text-dim uppercase">{label}</p>
      <p className="tabular text-sm font-semibold">{value}</p>
    </div>
  );
}