/**
 * Cálculos nutricionales — funciones puras, sin efectos secundarios.
 * Cada fórmula cita su fuente. Tests en __tests__/nutrition.test.ts
 */

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";

/**
 * Factores de actividad estándar (Harris-Benedict revisada / ACSM).
 * sedentary: trabajo sentado, sin ejercicio
 * light: ejercicio 1-3 días/semana
 * moderate: ejercicio 3-5 días/semana
 * active: ejercicio 6-7 días/semana
 * very_active: trabajo físico + entrenamiento duro
 */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export interface BmrInput {
  weightKg: number;
  heightCm: number;
  ageYears: number;
  sex: "male" | "female" | "other";
}

/**
 * TMB — Mifflin-St Jeor (1990), la fórmula con mejor evidencia poblacional.
 * H: 10P + 6.25A − 5T + 5 · M: 10P + 6.25A − 5T − 161
 * Para 'other' se usa la media de ambos (+/-81 kcal de diferencia; documentado).
 */
export function mifflinStJeor(input: BmrInput): number {
  const { weightKg, heightCm, ageYears, sex } = input;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  if (sex === "male") return base + 5;
  if (sex === "female") return base - 161;
  return base - 78; // media de +5 y −161
}

/**
 * TMB — Katch-McArdle, usa masa libre de grasa (más precisa si hay %grasa medidas).
 * BMR = 370 + 21.6 × MLG (kg)
 */
export function katchMcArdleBmr(weightKg: number, bodyFatPct: number): number {
  const leanMassKg = weightKg * (1 - bodyFatPct / 100);
  return 370 + 21.6 * leanMassKg;
}

/** Gasto energético total diario = TMB × factor de actividad. */
export function calculateTdee(bmr: number, activity: ActivityLevel): number {
  return bmr * ACTIVITY_FACTORS[activity];
}

export interface MacroSplit {
  proteinGperKgBodyweight: number;
  fatGperKgBodyweight: number;
}

/**
 * Distribución de macros a partir de kcal objetivo.
 * 1 g proteína = 4 kcal · 1 g carbohidrato = 4 kcal · 1 g grasa = 9 kcal.
 * Las kcal de grasa se fija primero (umbral mínimo 0.6 g/kg para salud hormonal),
 * proteína segundo, y los carbohidratos reciben el resto (ajuste automático).
 */
export function calculateMacros(
  targetKcal: number,
  weightKg: number,
  split: MacroSplit,
): { proteinG: number; carbsG: number; fatG: number; kcal: number } {
  const proteinG = Math.round(split.proteinGperKgBodyweight * weightKg);
  const fatG = Math.round(split.fatGperKgBodyweight * weightKg);
  const remainingKcal = targetKcal - (proteinG * 4 + fatG * 9);
  const carbsG = Math.max(0, Math.round(remainingKcal / 4));
  return { proteinG, carbsG, fatG, kcal: proteinG * 4 + carbsG * 4 + fatG * 9 };
}

/** 1 kg de tejido corporal ≈ 7700 kcal (definición estándar Max/Goede 2009 aprox.). */
export const KCAL_PER_KG = 7700;

/**
 * Ritmo semanal esperado de cambio de peso (kg/semana) dado un déficit/superávit
 * diario constante. Positivo = ganancia, negativo = pérdida.
 */
export function expectedWeeklyChangeKg(dailyKcalDeficit: number): number {
  return (dailyKcalDeficit * 7) / KCAL_PER_KG;
}

/** Media móvil de N días sobre una serie chronological (peso). */
export function movingAverage(
  series: { date: string; value: number }[],
  window: number,
): { date: string; value: number }[] {
  const out: { date: string; value: number }[] = [];
  for (let i = 0; i < series.length; i++) {
    const from = Math.max(0, i - window + 1);
    const slice = series.slice(from, i + 1);
    const avg = slice.reduce((acc, p) => acc + p.value, 0) / slice.length;
    out.push({ date: series[i].date, value: Math.round(avg * 100) / 100 });
  }
  return out;
}

/** Hidratación orientativa: ~35 ml/kg + 500 ml por cada 30 min de entreno. Solo orientativo. */
export function hydrationGuideMl(weightKg: number, trainingMinutes: number): {
  base: number;
  withTraining: number;
} {
  const base = Math.round(weightKg * 35);
  const extra = Math.round((trainingMinutes / 30) * 500);
  return { base, withTraining: base + extra };
}