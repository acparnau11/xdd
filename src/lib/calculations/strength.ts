/**
 * Cálculos de fuerza y volumen. Funciones puras con tests en __tests__/strength.test.ts
 */

export interface SetInput {
  reps: number;
  weightKg: number;
  isWarmup?: boolean;
}

/**
 * 1RM estimado — fórmula de Epley: w × (1 + reps/30).
 * Fiabilidad: precisa hasta ~10 reps; por encima de 12 la estimación se
 * infla y debe marcarse como muy aproximada.
 */
export function estimate1RM(weightKg: number, reps: number): {
  oneRm: number;
  reliable: boolean;
} {
  if (reps <= 0 || weightKg <= 0) return { oneRm: 0, reliable: false };
  const oneRm = weightKg * (1 + reps / 30);
  return { oneRm: Math.round(oneRm * 10) / 10, reliable: reps <= 12 };
}

/** Meilleur 1RM entre una lista de series (excluye series de calentamiento). */
export function best1RM(sets: SetInput[]): { oneRm: number; reliable: boolean } {
  let best = { oneRm: 0, reliable: false };
  for (const s of sets) {
    if (s.isWarmup) continue;
    const est = estimate1RM(s.weightKg, s.reps);
    if (est.oneRm > best.oneRm) best = est;
  }
  return best;
}

/** Tonnage (volumen total levantado) de un conjunto de series efectivas. */
export function totalTonnage(sets: SetInput[]): number {
  return sets
    .filter((s) => !s.isWarmup)
    .reduce((acc, s) => acc + s.reps * s.weightKg, 0);
}

/**
 * Series efectivas por grupo muscular en una semana (umbral configurable,
 * por defecto >= 6 series/semana como referencia de mantenimiento; >10 para crecimiento).
 */
export function effectiveSetsByMuscle(
  entries: { muscle: string; sets: SetInput[] }[],
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of entries) {
    out[e.muscle] = (out[e.muscle] ?? 0) + e.sets.filter((s) => !s.isWarmup).length;
  }
  return out;
}

/**
 * Detección simple de estancamiento: media de las últimas N sesiones
 * sin mejora respecto a la media de las N anteriores.
 */
export function detectStall(
  sessionBests: number[],
  windowSize = 4,
): { stalled: boolean; recentAvg: number; previousAvg: number } {
  if (sessionBests.length < windowSize * 2) {
    return { stalled: false, recentAvg: 0, previousAvg: 0 };
  }
  const recent = sessionBests.slice(-windowSize);
  const previous = sessionBests.slice(-windowSize * 2, -windowSize);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const recentAvg = avg(recent);
  const previousAvg = avg(previous);
  const improvement = previousAvg > 0 ? (recentAvg - previousAvg) / previousAvg : 0;
  return { stalled: improvement < 0.01, recentAvg, previousAvg };
}