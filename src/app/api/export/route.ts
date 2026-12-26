import { NextResponse, type NextRequest } from "next/server";
import { getServerClient } from "@/lib/supabase/server";

/**
 * Exportación CSV de datos del usuario autenticado.
 * - Allowlist estricta de tablas (nunca se exportan tablas arbitrarias).
 * - El filtro user_id lo impone RLS además del explícito.
 * - BOM UTF-8 para compatibilidad con Excel.
 */

const EXPORTABLE_TABLES: Record<string, { dateColumn: string | null }> = {
  weight_logs: { dateColumn: "logged_at" },
  measurements: { dateColumn: "measured_at" },
  nutrition_logs: { dateColumn: "logged_at" },
  water_logs: { dateColumn: "water_date" },
  steps_logs: { dateColumn: "step_date" },
  cardio_logs: { dateColumn: "cardio_date" },
  sleep_logs: { dateColumn: "sleep_date" },
  recovery_logs: { dateColumn: "recovery_date" },
  lab_results: { dateColumn: "tested_at" },
  blood_pressure_logs: { dateColumn: "measured_at" },
  sessions: { dateColumn: "session_date" },
  session_sets: { dateColumn: "created_at" },
  journal_entries: { dateColumn: "entry_date" },
  phases: { dateColumn: "start_date" },
  goals: { dateColumn: "created_at" },
};

const MAX_ROWS = 100_000;

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET(request: NextRequest) {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const table = params.get("table") ?? "";
  const from = params.get("from");
  const to = params.get("to");

  const spec = EXPORTABLE_TABLES[table];
  if (!spec) {
    return NextResponse.json(
      { error: `Tabla no exportable. Permitidas: ${Object.keys(EXPORTABLE_TABLES).join(", ")}` },
      { status: 400 },
    );
  }

  let query = supabase.from(table).select("*").eq("user_id", user.id);
  if (spec.dateColumn && from) query = query.gte(spec.dateColumn, from);
  if (spec.dateColumn && to) query = query.lte(spec.dateColumn, to);
  if (spec.dateColumn) query = query.order(spec.dateColumn, { ascending: true });

  const { data, error } = await query.limit(MAX_ROWS);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = (data ?? []) as Record<string, unknown>[];
  const columns =
    rows.length > 0
      ? Object.keys(rows[0])
      : ["user_id"];

  const lines: string[] = [];
  lines.push(columns.map(csvEscape).join(","));
  for (const row of rows) {
    lines.push(columns.map((c) => csvEscape(row[c])).join(","));
  }

  // BOM UTF-8: Excel abre correctamente los acentos
  const bom = "\uFEFF";
  const csv = bom + lines.join("\r\n") + "\r\n";

  const filename = `bp-os_${table}${from ? `_desde_${from}` : ""}${to ? `_hasta_${to}` : ""}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}