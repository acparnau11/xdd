"use client";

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
          <CartesianGrid stroke="#2a2e3a" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#8f95a3", fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: "#2a2e3a" }}
            minTickGap={24}
          />
          <YAxis
            tick={{ fill: "#8f95a3", fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={56}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => (Math.abs(v) >= 1000 ? v.toFixed(0) : v.toFixed(2))}
          />
          <Tooltip
            contentStyle={{ background: "#14161c", border: "1px solid #2a2e3a", borderRadius: 8, fontSize: 12 }}
            labelStyle={{ color: "#8f95a3" }}
            formatter={(value) => [
              `${typeof value === "number" ? value : String(value ?? "")} ${unit ?? ""}`.trim(),
              "Resultado",
            ]}
          />
          {hasRange && (
            <ReferenceArea
              y1={refLow ?? undefined}
              y2={refHigh ?? undefined}
              fill="#4ade80"
              fillOpacity={0.06}
              stroke="#4ade80"
              strokeOpacity={0.15}
            />
          )}
          <Line type="monotone" dataKey="value" stroke="#d4af37" strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}