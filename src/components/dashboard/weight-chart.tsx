"use client";
import { CHART } from "@/lib/chart-theme";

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
              <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.25} />
              <stop offset="100%" stopColor={CHART.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: CHART.tick, fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: CHART.grid }}
            minTickGap={24}
          />
          <YAxis
            tick={{ fill: CHART.tick, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            domain={["dataMin - 1", "dataMax + 1"]}
            width={48}
            tickFormatter={(v: number) => v.toFixed(1)}
          />
          <Tooltip
            contentStyle={{
              background: CHART.tooltipBg,
              border: `1px solid ${CHART.tooltipBorder}`,
              borderRadius: 8,
              fontSize: 12,
            }}
            labelStyle={{ color: CHART.tick }}
            formatter={(value, name) => [
              typeof value === "number" ? value.toFixed(2) + " kg" : String(value ?? ""),
              name === "weight" ? "Peso" : "Media 7d",
            ]}
          />
          <Area
            type="monotone"
            dataKey="weight"
            stroke={CHART.accent}
            strokeWidth={1.5}
            fill="url(#weightFill)"
            dot={false}
          />
          <Area
            type="monotone"
            dataKey="ma7"
            stroke={CHART.info}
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