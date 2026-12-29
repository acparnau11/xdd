"use client";
import { CHART } from "@/lib/chart-theme";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface LabPoint {
  date: string;
  value: number;
}

/**
 * Evolución de un parámetro de analítica. Si hay rango de referencia,
 * se dibuja como banda verde de fondo (ReferenceArea).
 */
export function LabTrendChart({
  data,
  refLow,
  refHigh,
  unit,
}: {
  data: LabPoint[];
  refLow?: number | null;
  refHigh?: number | null;
  unit?: string | null;
}) {
  if (data.length === 0) return null;
  const hasRange = refLow != null || refHigh != null;

  return (
    <div className="h-56 w-full" role="img" aria-label={`Evolución de ${unit ?? "parámetro"}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
          <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: CHART.tick, fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: CHART.grid }}
            minTickGap={24}
          />
          <YAxis
            tick={{ fill: CHART.tick, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={56}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(2))}
          />
          <Tooltip
            contentStyle={{ background: CHART.tooltipBg, border: `1px solid ${CHART.tooltipBorder}`, borderRadius: 8, fontSize: 12 }}
            labelStyle={{ color: CHART.tick }}
            formatter={(value) => [
              `${typeof value === "number" ? value : String(value ?? "")} ${unit ?? ""}`.trim(),
              "Resultado",
            ]}
          />
          {hasRange && (
            <ReferenceArea
              y1={refLow ?? undefined}
              y2={refHigh ?? undefined}
              fill={CHART.ok}
              fillOpacity={0.06}
              stroke={CHART.ok}
              strokeOpacity={0.15}
            />
          )}
          <Line type="monotone" dataKey="value" stroke={CHART.accent} strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}