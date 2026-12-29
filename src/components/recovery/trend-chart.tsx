"use client";
import { CHART } from "@/lib/chart-theme";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface RecoveryTrendPoint {
  date: string;
  sleepHours: number | null;
  score: number | null;
}

/** Tendencia 14 días: barras = horas de sueño, línea = score de recuperación. */
export function RecoveryTrendChart({ data }: { data: RecoveryTrendPoint[] }) {
  if (data.length === 0) return null;
  return (
    <div className="h-56 w-full" role="img" aria-label="Tendencia de sueño y recuperación">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: CHART.tick, fontSize: 10 }}
            tickLine={false}
            axisLine={{ stroke: CHART.grid }}
            minTickGap={20}
            tickFormatter={(v: string) => v.slice(5)}
          />
          <YAxis yAxisId="sleep" tick={{ fill: CHART.tick, fontSize: 10 }} tickLine={false} axisLine={false} width={36} domain={[0, 12]} />
          <YAxis yAxisId="score" orientation="right" tick={{ fill: CHART.tick, fontSize: 10 }} tickLine={false} axisLine={false} width={32} domain={[0, 100]} />
          <Tooltip
            contentStyle={{ background: CHART.tooltipBg, border: `1px solid ${CHART.tooltipBorder}`, borderRadius: 8, fontSize: 12 }}
            labelStyle={{ color: CHART.tick }}
          />
          <Bar yAxisId="sleep" dataKey="sleepHours" name="Sueño (h)" fill={CHART.info} opacity={0.5} radius={[3, 3, 0, 0]} />
          <Line yAxisId="score" type="monotone" dataKey="score" name="Score recuperación" stroke={CHART.accent} strokeWidth={2} dot={{ r: 2 }} connectNulls />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}