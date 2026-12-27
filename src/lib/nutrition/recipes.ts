/**
 * Núcleo puro de recetas y plantillas de comidas.
 *
 * Regla del proyecto: los macros SIEMPRE se resuelven a partir de
 * per_100g reales (foods o totales cacheados de recetas); aquí solo se
 * escala y suma, nunca se inventan valores.
 */

export interface MacroBundle {
  kcal?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  fiber_g?: number;
  sodium_mg?: number;
  potassium_mg?: number;
}

/**
 * Redondeo a 1 decimal con redondeo "half-up" tolerante a float: los valores
 * decimales exactos (p. ej. 7.05) pueden llegar como 7.049999… por error de
 * representación binaria y Math.round los tiraría hacia abajo. El épsilon
 * (1e-9) absorbe ese error sin afectar a valores con diferencia real ≥0.05.
 */
const round1 = (n: number) => Math.round((n + 1e-9) * 10) / 10;

/** Claves numéricas conocidas de un bundle (para suma por unión). */
const MACRO_KEYS = [
  "kcal",
  "protein_g",
  "carbs_g",
  "fat_g",
  "fiber_g",
  "sodium_mg",
  "potassium_mg",
] as const;

/**
 * Macros de `grams` a partir de macros por 100 g. Mantiene el conjunto de
 * claves del original (lo desconocido sigue desconocido, no se convierte en 0).
 */
export function scaleMacros(per100: MacroBundle, grams: number): MacroBundle {
  if (!Number.isFinite(grams) || grams <= 0) return {};
  const factor = grams / 100;
  const out: MacroBundle = {};
  for (const k of MACRO_KEYS) {
    const v = per100[k];
    if (typeof v === "number" && Number.isFinite(v)) out[k] = round1(v * factor);
  }
  return out;
}

/** Suma bundles: cada clave presente en ALGUNO se suma (ausente → 0 en la suma). */
export function sumMacros(bundles: MacroBundle[]): MacroBundle {
  const out: MacroBundle = {};
  for (const k of MACRO_KEYS) {
    let any = false;
    let total = 0;
    for (const b of bundles) {
      const v = b[k];
      if (typeof v === "number" && Number.isFinite(v)) {
        total += v;
        any = true;
      }
    }
    if (any) out[k] = round1(total);
  }
  return out;
}

export interface RecipeTotalsResult {
  /** Peso total en gramos de la receta (Σ ingredientes) */
  totalGrams: number;
  /** Macros totales de la receta entera */
  totals: MacroBundle;
  /** Macros por 100 g de receta (cacheable en recipes.totals_per_100g) */
  per100g: MacroBundle;
}

/**
 * Totales de una receta a partir de sus ingredientes resueltos
 * (per100g de cada alimento + gramos). Si el peso total es 0, devuelve
 * bundles vacíos (nunca divide por cero ni inventa).
 */
export function computeRecipeTotals(
  ingredients: { per100: MacroBundle; grams: number }[],
): RecipeTotalsResult {
  const totalGrams = ingredients.reduce(
    (acc, ing) => acc + (Number.isFinite(ing.grams) && ing.grams > 0 ? ing.grams : 0),
    0,
  );
  const scaled = ingredients.map((ing) => scaleMacros(ing.per100, ing.grams));
  const totals = sumMacros(scaled);
  if (totalGrams <= 0) return { totalGrams: 0, totals: {}, per100g: {} };
  const per100g: MacroBundle = {};
  for (const k of MACRO_KEYS) {
    const v = totals[k];
    if (typeof v === "number") per100g[k] = round1((v / totalGrams) * 100);
  }
  return { totalGrams, totals, per100g };
}

/**
 * Desglose diario de una plantilla de comidas: totales por comida + total día.
 * Los items llegan ya resueltos (per100 + gramos) — la resolución de
 * alimentos/recetas es responsabilidad del servidor (actions).
 */
export function templateDayTotals(
  meals: { meal: string; items: { per100: MacroBundle; grams: number }[] }[],
): { perMeal: Record<string, MacroBundle>; day: MacroBundle } {
  const perMeal: Record<string, MacroBundle> = {};
  const allScaled: MacroBundle[] = [];
  for (const m of meals) {
    const scaled = m.items.map((it) => scaleMacros(it.per100, it.grams));
    perMeal[m.meal] = sumMacros(scaled);
    allScaled.push(...scaled);
  }
  return { perMeal, day: sumMacros(allScaled) };
}