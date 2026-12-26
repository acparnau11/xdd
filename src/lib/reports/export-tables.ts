/**
 * Catálogo único de tablas exportables a CSV.
 *
 * Fuente de verdad compartida entre el route handler (/api/export) y la UI:
 * la allowlist vive aquí una sola vez para que API e interfaz nunca diverjan.
 * `dateColumn` indica la columna temporal con la que se filtra el periodo
 * (null = tabla sin eje temporal propio).
 */
export interface ExportTableSpec {
  /** Nombre de la tabla en Supabase (clave del query param ?table=) */
  table: string;
  /** Etiqueta legible en español para la UI */
  label: string;
  /** Columna de fecha usada para filtrar desde/hasta */
  dateColumn: string | null;
}

export const EXPORT_TABLES: ExportTableSpec[] = [
  { table: "weight_logs", label: "Peso corporal", dateColumn: "logged_at" },
  { table: "measurements", label: "Perímetros", dateColumn: "measured_at" },
  { table: "nutrition_logs", label: "Ingestas nutricionales", dateColumn: "logged_at" },
  { table: "water_logs", label: "Agua", dateColumn: "water_date" },
  { table: "steps_logs", label: "Pasos", dateColumn: "step_date" },
  { table: "cardio_logs", label: "Cardio", dateColumn: "cardio_date" },
  { table: "sleep_logs", label: "Sueño", dateColumn: "sleep_date" },
  { table: "recovery_logs", label: "Recuperación (HRV, fatiga…)", dateColumn: "recovery_date" },
  { table: "lab_results", label: "Analíticas de laboratorio", dateColumn: "tested_at" },
  { table: "blood_pressure_logs", label: "Presión arterial", dateColumn: "measured_at" },
  { table: "sessions", label: "Sesiones de entrenamiento", dateColumn: "session_date" },
  { table: "session_sets", label: "Series (detalle)", dateColumn: "created_at" },
  { table: "journal_entries", label: "Diario", dateColumn: "entry_date" },
  { table: "phases", label: "Fases de planificación", dateColumn: "start_date" },
  { table: "goals", label: "Objetivos", dateColumn: "created_at" },
];

/** Mapa table → spec, para búsqueda O(1) en el route handler. */
export const EXPORT_TABLES_BY_KEY: Record<string, ExportTableSpec> = Object.fromEntries(
  EXPORT_TABLES.map((t) => [t.table, t]),
);