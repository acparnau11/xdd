"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface WeightPoint {
  date: string;
  weight: number;
  ma7: number | null;
}

/** Gráfico de evolución de peso con media móvil de 7 días. */
export function WeightChart({ data }: { data: WeightPoint[] }) {
  if (data.length === 0) return null;
  return (
    <div className="h-56 w-full" role="img" aria-label="Evolución de peso">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <defs>
            <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d4af37" stopOpacity={0.25} />
              <stop offset="100%" stopColor="#d4af37" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="#2a2e3a" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#8f95a3", fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: "#2a2e3a" }}
            minTickGap={24}
          />
          <YAxis
            tick={{ fill: "#8f95a3", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            domain={["dataMin - 1", "dataMax + 1"]}
            width={48}
            tickFormatter={(v: number) => v.toFixed(1)}
          />
          <Tooltip
            contentStyle={{
              background: "#14161c",
              border: "1px solid #2a2e3a",
              borderRadius: 8,
              fontSize: 12,
            }}
            labelStyle={{ color: "#8f95a3" }}
            formatter={(value, name) => [
              typeof value === "number" ? value.toFixed(2) + " kg" : String(value ?? ""),
              name === "weight" ? "Peso" : "Media 7d",
            ]}
          />
          <Area
            type="monotone"
            dataKey="weight"
            stroke="#d4af37"
            strokeWidth={1.5}
            fill="url(#weightFill)"
            dot={false}
          />
          <Area
            type="monotone"
            dataKey="ma7"
            stroke="#60a5fa"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            fill="none"
            dot={false}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}