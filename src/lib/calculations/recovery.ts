/**
 * Indicador de recuperación — TRANSPARENTE y CONFIGURABLE.
 *
 * Diseño: score 0-100 compuesto por componentes normalizados, con pesos
 * ajustables por el usuario (Settings). No es diagnóstico médico y no
 * autoriza automáticamente a entrenar intenso.
 */

export interface RecoveryComponents {
  /** horas de sueño (0-10 h => 0-1) */
  sleepHours?: number;
  /** calidad de sueño 1-5 */
  sleepQuality?: number;
  /** HRV ms — se normaliza contra la línea base personal del atleta */
  hrvMs?: number;
  /** fatiga percibida 1-5 (1=baja) */
  fatigue?: number;
  /** agujas 1-5 (1=bajas) */
  soreness?: number;
  /** estrés 1-5 (1=bajo) */
  stress?: number;
}

export interface RecoveryWeights {
  sleepHours: number;
  sleepQuality: number;
  hrv: number;
  fatigue: number;
  soreness: number;
  stress: number;
}

export const DEFAULT_RECOVERY_WEIGHTS: RecoveryWeights = {
  sleepHours: 0.3,
  sleepQuality: 0.15,
  hrv: 0.25,
  fatigue: 0.15,
  soreness: 0.1,
  stress: 0.05,
};

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

/** Normaliza una escala 1-5 a 0-1 (1 => 0, 5 => 1). */
function scale15to01(value: number): number {
  return clamp01((value - 1) / 4);
}

export interface RecoveryScoreResult {
  score: number; // 0-100
  components: { name: string; normalized: number; weight: number; contribution: number }[];
  incomplete: boolean; // faltan componentes => score menos fiable
}

/**
 * Calcula el score de recuperación. Cada componente se normaliza 0-1 y se
 * pondera. Los componentes ausentes se excluyen y se renormalizan los pesos;
 * se marca `incomplete` para que la UI lo advierta.
 */
export function calculateRecoveryScore(
  components: RecoveryComponents,
  weights: RecoveryWeights = DEFAULT_RECOVERY_WEIGHTS,
  hrvBaselineMs?: number,
): RecoveryScoreResult {
  const rows: { name: string; normalized: number; weight: number }[] = [];

  if (components.sleepHours !== undefined) {
    // 0-10 h => 0-1; >8.5h ya no suma (sofásise del sueño descartado a propósito)
    rows.push({ name: "Duración sueño", normalized: clamp01(components.sleepHours / 9), weight: weights.sleepHours });
  }
  if (components.sleepQuality !== undefined) {
    rows.push({ name: "Calidad sueño", normalized: scale15to01(components.sleepQuality), weight: weights.sleepQuality });
  }
  if (components.hrvMs !== undefined && hrvBaselineMs && hrvBaselineMs > 0) {
    // HRV relativa a la base personal: ratio 0.7-1.3 => 0-1
    const ratio = components.hrvMs / hrvBaselineMs;
    rows.push({ name: "HRV vs base", normalized: clamp01((ratio - 0.7) / 0.6), weight: weights.hrv });
  }
  if (components.fatigue !== undefined) {
    rows.push({ name: "Fatiga (invertida)", normalized: 1 - scale15to01(components.fatigue), weight: weights.fatigue });
  }
  if (components.soreness !== undefined) {
    rows.push({ name: "Agujetas (invertido)", normalized: 1 - scale15to01(components.soreness), weight: weights.soreness });
  }
  if (components.stress !== undefined) {
    rows.push({ name: "Estrés (invertido)", normalized: 1 - scale15to01(components.stress), weight: weights.stress });
  }

  const totalWeight = rows.reduce((acc, r) => acc + r.weight, 0);
  if (totalWeight === 0) {
    return { score: 0, components: [], incomplete: true };
  }

  const componentRows = rows.map((r) => ({
    ...r,
    contribution: (r.normalized * r.weight) / totalWeight,
  }));

  const score = Math.round(
    componentRows.reduce((acc, r) => acc + r.contribution, 0) * 100,
  );

  const allPresent =
    components.sleepHours !== undefined &&
    components.sleepQuality !== undefined &&
    components.hrvMs !== undefined &&
    components.fatigue !== undefined &&
    components.soreness !== undefined &&
    components.stress !== undefined;

  return { score, components: componentRows, incomplete: !allPresent };
}