/**
 * Agregación de datos para informes periódicos — funciones puras testables.
 *
 * El contenido de un informe distingue SIEMPRE cuatro niveles (filosofía del
 * producto: no confundir hechos con hipótesis):
 *  1. measured_facts  — hechos medidos (con cifras y unidades)
 *  2. trends           — tendencias estadísticas (derivadas de hechos)
 *  3. hypotheses       — hipótesis (posibles causas, nunca afirmadas como hecho)
 *  4. recommendations  — aspectos a revisar / objetivos del siguiente periodo
 * Además `data_gaps` señala dónde hay datos insuficientes.
 */

export interface ReportPeriod {
  start: string; // YYYY-MM-DD
  end: string;
}

export interface WeightEntry { date: string; kg: number }
export interface NutritionEntry { date: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number }
export interface SessionEntry { date: string; tonnage: number; effectiveSets: number; muscles: string[] }
export interface SleepEntry { date: string; hours: number | null }
export interface RecoveryEntry { date: string; score: number | null }
export interface CardioEntry { date: string; minutes: number }
export interface StepsEntry { date: string; steps: number }

export interface ReportContent {
  period: ReportPeriod;
  measured_facts: string[];
  trends: string[];
  hypotheses: string[];
  recommendations: string[];
  data_gaps: string[];
  raw: Record<string, unknown>;
}

function daysInRange(start: string, end: string): number {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

function avg(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/**
 * Construye el contenido estructurado de un informe a partir de los datos
 * del periodo. Ningún dato se inventa: si falta, va a data_gaps.
 */
export function buildReport(input: {
  period: ReportPeriod;
  weights: WeightEntry[];
  nutrition: NutritionEntry[];
  sessions: SessionEntry[];
  sleep: SleepEntry[];
  recovery: RecoveryEntry[];
  cardio: CardioEntry[];
  steps: StepsEntry[];
}): ReportContent {
  const { period } = input;
  const days = daysInRange(period.start, period.end);
  const facts: string[] = [];
  const trends: string[] = [];
  const hypotheses: string[] = [];
  const recommendations: string[] = [];
  const gaps: string[] = [];

  // --- Peso (hechos medidos) ---
  const w = input.weights;
  if (w.length === 0) {
    gaps.push("Sin registros de peso en el periodo: no puede evaluarse el ritmo de cambio.");
  } else {
    const first = w[0].kg;
    const last = w[w.length - 1].kg;
    const change = last - first;
    facts.push(`Peso: ${w.length} registros; de ${first.toFixed(2)} kg a ${last.toFixed(2)} kg (${change >= 0 ? "+" : ""}${change.toFixed(2)} kg en ${days} días).`);
    facts.push(`Media del periodo: ${avg(w.map((x) => x.kg))!.toFixed(2)} kg.`);
    if (w.length >= 7) {
      const weeklyRate = (change / days) * 7;
      trends.push(`Ritmo de cambio: ${weeklyRate >= 0 ? "+" : ""}${weeklyRate.toFixed(2)} kg/semana (tendencia lineal sobre los extremos del periodo).`);
      if (Math.abs(weeklyRate) > 1.0) {
        hypotheses.push(`Hipótesis: un ritmo |${weeklyRate.toFixed(2)}| kg/semana es agresivo; conviene revisar si es intencional.`);
      }
    } else {
      gaps.push("Menos de 7 registros de peso: la tendencia semanal es poco fiable.");
    }
  }

  // --- Nutrición ---
  const nDays = new Set(input.nutrition.map((x) => x.date)).size;
  if (nDays === 0) {
    gaps.push("Sin registros nutricionales: adherencia y balance energético no evaluables.");
  } else {
    const kcalAvg = avg(input.nutrition.map((x) => x.kcal))!;
    const protAvg = avg(input.nutrition.map((x) => x.protein_g))!;
    facts.push(`Nutrición: ${nDays}/${days} días con registro (${((nDays / days) * 100).toFixed(0)}% de adherencia al registro).`);
    facts.push(`Media de ingesta: ${kcalAvg.toFixed(0)} kcal · ${protAvg.toFixed(0)} g proteína/día.`);
    if (nDays / days < 0.7) {
      recommendations.push("Mejorar la adherencia al registro nutricional (objetivo ≥70% de días).");
    }
  }

  // --- Entrenamiento ---
  if (input.sessions.length === 0) {
    gaps.push("Sin sesiones de entrenamiento registradas: volumen y progresión no evaluables.");
  } else {
    const totalSets = input.sessions.reduce((a, s) => a + s.effectiveSets, 0);
    const totalTonnage = input.sessions.reduce((a, s) => a + s.tonnage, 0);
    facts.push(`Entrenamiento: ${input.sessions.length} sesiones · ${totalSets} series efectivas · ${(totalTonnage / 1000).toFixed(1)} t de tonnage.`);
    const freq = (input.sessions.length / days) * 7;
    trends.push(`Frecuencia media: ${freq.toFixed(1)} sesiones/semana.`);
  }

  // --- Sueño ---
  const sleepHours = input.sleep.map((x) => x.hours).filter((h): h is number => h != null);
  if (sleepHours.length === 0) {
    gaps.push("Sin registro de sueño: recuperación no evaluable.");
  } else {
    const sAvg = avg(sleepHours)!;
    facts.push(`Sueño: media ${sAvg.toFixed(1)} h/noche (${sleepHours.length} noches).`);
    if (sAvg < 6.5) {
      hypotheses.push(`Hipótesis: sueño medio bajo (${sAvg.toFixed(1)} h) puede limitar la recuperación.`);
      recommendations.push("Revisar higiene de sueño y duración antes de subir volumen.");
    }
  }

  // --- Recuperación ---
  const recScores = input.recovery.map((x) => x.score).filter((s): s is number => s != null);
  if (recScores.length === 0) {
    gaps.push("Sin métricas de recuperación (HRV/fatiga): score no calculable.");
  } else {
    facts.push(`Score de recuperación medio: ${avg(recScores)!.toFixed(0)}/100 (${recScores.length} días).`);
  }

  // --- Cardio / pasos ---
  const cardioMin = input.cardio.reduce((a, c) => a + c.minutes, 0);
  if (cardioMin > 0) facts.push(`Cardio: ${cardioMin.toFixed(0)} min totales en el periodo.`);
  const stepsAvg = avg(input.steps.map((s) => s.steps));
  if (stepsAvg !== null) facts.push(`Pasos: media ${stepsAvg.toFixed(0)}/día.`);

  return {
    period,
    measured_facts: facts,
    trends,
    hypotheses,
    recommendations,
    data_gaps: gaps,
    raw: {
      weights: w.length,
      nutrition_days: nDays,
      sessions: input.sessions.length,
      sleep_nights: sleepHours.length,
      recovery_days: recScores.length,
      cardio_minutes: cardioMin,
    },
  };
}