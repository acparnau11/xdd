"use client";

import { useMemo, useState } from "react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SelectField } from "@/components/ui/input";
import { Download } from "lucide-react";
import { EXPORT_TABLES } from "@/lib/reports/export-tables";

/**
 * Exportación CSV de datos propios.
 *
 * El enlace de descarga es un <a> plano (nunca <Link>): los route handlers
 * no son páginas y <Link> prefetch ejecutaría el handler sin interactuar.
 * El servidor responde con Content-Disposition: attachment y el navegador
 * descarga sin salir de la página.
 */
export function ExportCard() {
  const [table, setTable] = useState(EXPORT_TABLES[0].table);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const spec = EXPORT_TABLES.find((t) => t.table === table);

  const href = useMemo(() => {
    const params = new URLSearchParams({ table });
    if (spec?.dateColumn && from) params.set("from", from);
    if (spec?.dateColumn && to) params.set("to", to);
    return `/api/export?${params.toString()}`;
  }, [table, from, to, spec?.dateColumn]);

  const dateInputClass =
    "h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone focus:border-accent-dim focus:outline-none disabled:opacity-50";

  return (
    <Card>
      <CardHeader
        title="Exportar datos (CSV)"
        subtitle="Descarga tus datos en bruto. CSV UTF-8 con BOM (compatible con Excel); el acceso a filas lo acota RLS + user_id."
      />
      <CardBody className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <SelectField label="Tabla" value={table} onChange={(e) => setTable(e.target.value)}>
            {EXPORT_TABLES.map((t) => (
              <option key={t.table} value={t.table}>
                {t.label}
              </option>
            ))}
          </SelectField>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium tracking-wide text-ash uppercase">Desde</span>
            <input
              type="date"
              value={from}
              disabled={!spec?.dateColumn}
              onChange={(e) => setFrom(e.target.value)}
              className={dateInputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium tracking-wide text-ash uppercase">Hasta</span>
            <input
              type="date"
              value={to}
              disabled={!spec?.dateColumn}
              onChange={(e) => setTo(e.target.value)}
              className={dateInputClass}
            />
          </label>
          <div className="flex items-end">
            {/* <a> plano a propósito: los route handlers no son páginas y <Link> prefetch ejecutaría el handler */}
            <a
              href={href}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent transition-all hover:bg-accent-bright active:scale-[0.98]"
            >
              <Download className="size-4" aria-hidden /> Descargar CSV
            </a>
          </div>
        </div>
        <p className="text-xs text-dim">
          Sin fechas = histórico completo (máx. 100.000 filas). Las fechas filtran por la columna
          temporal de cada tabla{spec?.dateColumn ? ` (aquí: ${spec.dateColumn})` : ""}.
        </p>
      </CardBody>
    </Card>
  );
}