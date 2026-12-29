"use client";
import { CHART } from "@/lib/chart-theme";

import { useState } from "react";
import Link from "next/link";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  ExerciseProgress,
  BlockSummary,
  ExerciseBlockDelta,
} from "@/lib/training/analysis";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { SelectField } from "@/components/ui/input";
import { cn } from "@/lib/cn";

const PHASE_TYPE_LABEL: Record<string, string> = {
  bulking: "Volumen",
  cutting: "Definición",
  maintenance: "Mantenimiento",
  comp_prep: "Preparación competición",
  deload: "Descarga",
  other: "Otro",
};

/** Tabla de PR por ejercicio: filas clicables/teclado para seleccionar el gráfico. */
function PrTable({
  exercises,
  selectedId,
  onSelect,
}: {
  exercises: ExerciseProgress[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-edge text-left text-[11px] tracking-wider text-dim uppercase">
            <th className="px-2 py-2">Ejercicio</th>
            <th className="px-2 py-2">Grupo</th>
            <th className="px-2 py-2 text-right">Sesiones</th>
            <th className="px-2 py-2 text-right">Series</th>
            <th className="px-2 py-2">Mejor e1RM</th>
            <th className="px-2 py-2">Máx carga</th>
            <th className="px-2 py-2">Máx reps</th>
            <th className="px-2 py-2">Estado</th>
          </tr>
        </thead>
        <tbody>
          {exercises.map((e) => {
            const selected = e.exercise_id === selectedId;
            return (
              <tr
                key={e.exercise_id}
                onClick={() => onSelect(e.exercise_id)}
                tabIndex={0}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    onSelect(e.exercise_id);
                  }
                }}
                className={cn(
                  "cursor-pointer border-b border-edge/40 transition-colors last:border-0 hover:bg-steel/40 focus-visible:bg-steel/40 focus-visible:outline-none",
                  selected && "bg-accent/5",
                )}
              >
                <td className={cn("px-2 py-2 font-medium", selected ? "text-accent" : "text-bone")}>
                  {e.name}
                </td>
                <td className="px-2 py-2 text-xs text-ash">{e.muscle || "—"}</td>
                <td className="px-2 py-2 text-right tabular text-ash">{e.sessions}</td>
                <td className="px-2 py-2 text-right tabular text-ash">{e.effectiveSets}</td>
                <td className="px-2 py-2">
                  {e.bestE1rm.oneRm > 0 ? (
                    <span className="flex items-center gap-1.5">
                      <span className="tabular font-semibold text-bone">
                        {Math.round(e.bestE1rm.oneRm * 10) / 10} kg
                      </span>
                      {!e.bestE1rm.reliable && (
                        <Badge tone="warn" className="text-[10px]">
                          &gt;12 reps ≈
                        </Badge>
                      )}
                      <span className="text-xs text-dim">{e.bestE1rmDate}</span>
                    </span>
                  ) : (
                    <span className="text-dim">—</span>
                  )}
                </td>
                <td className="px-2 py-2 tabular text-ash">
                  {e.heaviest
                    ? `${e.heaviest.weight_kg} kg × ${e.heaviest.reps} · ${e.heaviest.date}`
                    : "—"}
                </td>
                <td className="px-2 py-2 tabular text-ash">
                  {e.maxReps
                    ? `${e.maxReps.reps} @ ${e.maxReps.weight_kg} kg · ${e.maxReps.date}`
                    : "—"}
                </td>
                <td className="px-2 py-2">
                  {e.stall.stalled ? (
                    <Badge tone="bad">Estancamiento</Badge>
                  ) : e.sessionBests.length >= 8 ? (
                    <Badge tone="ok">En progresión</Badge>
                  ) : (
                    <Badge tone="neutral">
                      {e.sessionBests.length} día{e.sessionBests.length === 1 ? "" : "s"}
                    </Badge>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Gráfico de progresión: mejor e1RM (Epley) por día de entrenamiento. */
function ProgressionChart({ exercise }: { exercise: ExerciseProgress }) {
  const points = exercise.sessionBests;
  const stall = exercise.stall;
  return (
    <div className="mt-4">
      {points.length >= 2 ? (
        <div
          className="h-64 w-full"
          role="img"
          aria-label={`Progresión de e1RM estimado para ${exercise.name}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
              <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: CHART.tick, fontSize: 10 }}
                tickLine={false}
                axisLine={{ stroke: CHART.grid }}
                minTickGap={24}
                tickFormatter={(v: string) => v.slice(5)}
              />
              <YAxis
                tick={{ fill: CHART.tick, fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={44}
                domain={["dataMin - 5", "dataMax + 5"]}
              />
              <Tooltip
                contentStyle={{
                  background: CHART.tooltipBg,
                  border: `1px solid ${CHART.tooltipBorder}`,
                  borderRadius: 8,
                  fontSize: 12,
                }}
                labelStyle={{ color: CHART.tick }}
                formatter={(value) => [`${Math.round(Number(value) * 10) / 10} kg`, "e1RM estimado"]}
              />
              <Line
                type="monotone"
                dataKey="oneRm"
                name="e1RM estimado"
                stroke={CHART.accent}
                strokeWidth={2}
                dot={{ r: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="mt-4 text-xs text-dim">
          Con {points.length} día{points.length === 1 ? "" : "s"} de series efectivas todavía no
          hay tendencia que dibujar (se necesitan al menos 2).
        </p>
      )}
      <p className="mt-2 text-xs text-ash">
        {points.length >= 8 ? (
          stall.stalled ? (
            <>
              <span className="font-medium text-bad">Estancamiento:</span> media de las últimas 4
              sesiones {Math.round(stall.recentAvg * 10) / 10} kg frente a{" "}
              {Math.round(stall.previousAvg * 10) / 10} kg en las 4 anteriores.
            </>
          ) : (
            <>
              <span className="font-medium text-ok">En progresión:</span> media de las últimas 4
              sesiones {Math.round(stall.recentAvg * 10) / 10} kg frente a{" "}
              {Math.round(stall.previousAvg * 10) / 10} kg en las 4 anteriores.
            </>
          )
        ) : (
          <>
            Detección de estancamiento disponible con ≥8 días de datos (actual: {points.length}).
          </>
        )}
      </p>
    </div>
  );
}

/** Comparación entre bloques (fases del planificador): resumen + delta por ejercicio. */
function BlockComparison({
  blocks,
  deltas,
}: {
  blocks: BlockSummary[];
  deltas: ExerciseBlockDelta[];
}) {
  if (blocks.length === 0) {
    return (
      <EmptyState
        title="Sin fases de planificación"
        description="La comparación entre bloques asigna cada sesión a la fase del planificador cuyas fechas contiene. Crea al menos una fase para activarla."
        action={
          <Link
            href="/planner"
            className="text-xs font-medium text-accent underline underline-offset-4 hover:text-accent-bright"
          >
            Ir al Planificador
          </Link>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-edge text-left text-[11px] tracking-wider text-dim uppercase">
              <th className="px-2 py-2">Fase</th>
              <th className="px-2 py-2">Tipo</th>
              <th className="px-2 py-2">Fechas</th>
              <th className="px-2 py-2 text-right">Días</th>
              <th className="px-2 py-2 text-right">Sesiones</th>
              <th className="px-2 py-2 text-right">Series</th>
              <th className="px-2 py-2 text-right">Tonnage</th>
              <th className="px-2 py-2 text-right">Series/sem</th>
              <th className="px-2 py-2 text-right">Tonnage/sem</th>
            </tr>
          </thead>
          <tbody>
            {blocks.map((b) => (
              <tr key={b.phase_id} className="border-b border-edge/40 last:border-0">
                <td className="px-2 py-2 font-medium text-bone">{b.name}</td>
                <td className="px-2 py-2 text-xs text-ash">
                  {PHASE_TYPE_LABEL[b.phase_type] ?? b.phase_type}
                </td>
                <td className="px-2 py-2 tabular text-xs text-ash">
                  {b.start} → {b.end ?? "en curso"}
                </td>
                <td className="px-2 py-2 text-right tabular text-ash">{b.days}</td>
                <td className="px-2 py-2 text-right tabular text-ash">{b.sessions}</td>
                <td className="px-2 py-2 text-right tabular text-ash">{b.effectiveSets}</td>
                <td className="px-2 py-2 text-right tabular text-ash">
                  {(b.tonnage / 1000).toFixed(1)} t
                </td>
                <td className="px-2 py-2 text-right tabular text-ash">{b.weeklySets}</td>
                <td className="px-2 py-2 text-right tabular text-ash">
                  {(b.weeklyTonnage / 1000).toFixed(1)} t
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h4 className="text-xs font-medium tracking-wide text-ash uppercase">
          Ejercicios presentes en ≥2 bloques ({deltas.length})
        </h4>
        {deltas.length === 0 ? (
          <p className="mt-2 text-xs text-dim">
            Ningún ejercicio tiene series efectivas en al menos dos bloques todavía.
          </p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-edge text-left text-[11px] tracking-wider text-dim uppercase">
                  <th className="px-2 py-2">Ejercicio</th>
                  <th className="px-2 py-2">Grupo</th>
                  <th className="px-2 py-2">Mejor e1RM por bloque</th>
                  <th className="px-2 py-2 text-right">Δ %</th>
                </tr>
              </thead>
              <tbody>
                {deltas.map((d) => (
                  <tr key={d.exercise_id} className="border-b border-edge/40 last:border-0">
                    <td className="px-2 py-2 font-medium text-bone">{d.name}</td>
                    <td className="px-2 py-2 text-xs text-ash">{d.muscle || "—"}</td>
                    <td className="px-2 py-2">
                      <span className="flex flex-wrap gap-1.5">
                        {d.perBlock.map((b) => (
                          <span
                            key={b.phase_id}
                            className="rounded border border-edge bg-carbon px-2 py-0.5 text-[11px] text-ash"
                          >
                            {b.name}: <span className="tabular text-bone">{b.bestOneRm} kg</span>
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right">
                      {d.changePct == null ? (
                        <span className="text-dim">—</span>
                      ) : (
                        <Badge tone={d.changePct > 0 ? "ok" : d.changePct < 0 ? "bad" : "neutral"}>
                          {d.changePct > 0 ? "+" : ""}
                          {d.changePct.toFixed(1)}%
                        </Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function AnalysisView({
  exercises,
  blocks,
  deltas,
}: {
  exercises: ExerciseProgress[];
  blocks: BlockSummary[];
  deltas: ExerciseBlockDelta[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    exercises[0]?.exercise_id ?? null,
  );
  const selected =
    exercises.find((e) => e.exercise_id === selectedId) ?? exercises[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader
          title="Récords personales por ejercicio"
          subtitle="Solo series efectivas (no calentamiento, reps>0, peso>0). e1RM = estimación Epley w×(1+reps/30); fiable hasta ~12 reps. Pulsa una fila para ver su progresión."
        />
        <CardBody>
          {exercises.length === 0 ? (
            <EmptyState
              title="Sin series registradas"
              description="Registra series con peso y reps en Training Center y aparecerán aquí."
              action={
                <Link
                  href="/training"
                  className="text-xs font-medium text-accent underline underline-offset-4 hover:text-accent-bright"
                >
                  Ir a Training Center
                </Link>
              }
            />
          ) : (
            <PrTable
              exercises={exercises}
              selectedId={selected?.exercise_id ?? null}
              onSelect={setSelectedId}
            />
          )}
        </CardBody>
      </Card>

      {selected && (
        <Card>
          <CardHeader
            title="Progresión de carga"
            subtitle={`Mejor e1RM estimado por día de entrenamiento — ${selected.name}`}
          />
          <CardBody>
            <SelectField
              label="Ejercicio"
              value={selected.exercise_id}
              onChange={(ev) => setSelectedId(ev.target.value)}
              className="max-w-xs"
            >
              {exercises.map((e) => (
                <option key={e.exercise_id} value={e.exercise_id}>
                  {e.name}
                  {e.muscle ? ` · ${e.muscle}` : ""}
                </option>
              ))}
            </SelectField>
            <ProgressionChart exercise={selected} />
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Comparación entre bloques"
          subtitle="Cada sesión cuenta en la fase del planificador cuyo rango de fechas contiene su fecha. Una sesión en el solape de dos fases cuenta en ambas."
        />
        <CardBody>
          <BlockComparison blocks={blocks} deltas={deltas} />
        </CardBody>
      </Card>
    </div>
  );
}