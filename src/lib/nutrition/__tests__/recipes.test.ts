import { describe, it, expect } from "vitest";
import {
  scaleMacros,
  sumMacros,
  computeRecipeTotals,
  templateDayTotals,
  type MacroBundle,
} from "../recipes";

describe("scaleMacros", () => {
  it("escala linealmente y redondea a 0.1", () => {
    const per100: MacroBundle = { kcal: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6 };
    expect(scaleMacros(per100, 50)).toEqual({ kcal: 82.5, protein_g: 15.5, carbs_g: 0, fat_g: 1.8 });
    expect(scaleMacros(per100, 137)).toEqual({ kcal: 226.1, protein_g: 42.5, carbs_g: 0, fat_g: 4.9 });
  });

  it("mantiene el conjunto de claves (lo absent no se convierte en 0)", () => {
    expect(scaleMacros({ kcal: 100 }, 200)).toEqual({ kcal: 200 });
  });

  it("gramos <= 0 o NaN → bundle vacío", () => {
    expect(scaleMacros({ kcal: 100 }, 0)).toEqual({});
    expect(scaleMacros({ kcal: 100 }, -5)).toEqual({});
    expect(scaleMacros({ kcal: 100 }, NaN)).toEqual({});
  });
});

describe("sumMacros", () => {
  it("suma por unión de claves", () => {
    const a: MacroBundle = { kcal: 100, protein_g: 10 };
    const b: MacroBundle = { kcal: 50.25, fat_g: 5, fiber_g: 1 };
    expect(sumMacros([a, b])).toEqual({ kcal: 150.3, protein_g: 10, fat_g: 5, fiber_g: 1 });
  });

  it("lista vacía → {}", () => {
    expect(sumMacros([])).toEqual({});
  });
});

describe("computeRecipeTotals", () => {
  const avena: MacroBundle = { kcal: 379, protein_g: 13, carbs_g: 67, fat_g: 6.5 };
  const platano: MacroBundle = { kcal: 89, protein_g: 1.1, carbs_g: 23, fat_g: 0.3 };

  it("per100g ponderado por peso: 100g+100g → media simple", () => {
    const { totalGrams, totals, per100g } = computeRecipeTotals([
      { per100: avena, grams: 100 },
      { per100: platano, grams: 100 },
    ]);
    expect(totalGrams).toBe(200);
    expect(totals.kcal).toBeCloseTo(468, 1);
    // (379+89)/200*100 = 234
    expect(per100g.kcal).toBeCloseTo(234, 1);
    expect(per100g.protein_g).toBeCloseTo(7.1, 1);
  });

  it("round-trip: totals escalados desde per100g reproducen el peso total", () => {
    const { totalGrams, per100g } = computeRecipeTotals([
      { per100: avena, grams: 80 },
      { per100: platano, grams: 120 },
    ]);
    const back = scaleMacros(per100g, totalGrams);
    expect(back.kcal).toBeCloseTo((80 * 379 + 120 * 89) / 100, 0.5);
  });

  it("ingredientes sin una clave → esa clave ausente en totales (no 0 inventado)", () => {
    const { totals } = computeRecipeTotals([
      { per100: { kcal: 100, protein_g: 10 }, grams: 100 },
      { per100: { kcal: 200, fat_g: 5 }, grams: 100 },
    ]);
    expect(totals).toEqual({ kcal: 300, protein_g: 10, fat_g: 5 });
    expect(totals.carbs_g).toBeUndefined();
  });

  it("vacío o peso 0 → bundles vacíos, sin división por cero", () => {
    expect(computeRecipeTotals([])).toEqual({ totalGrams: 0, totals: {}, per100g: {} });
    expect(computeRecipeTotals([{ per100: avena, grams: 0 }]).per100g).toEqual({});
  });
});

describe("templateDayTotals", () => {
  it("desglose por comida + total día", () => {
    const meals = [
      {
        meal: "breakfast",
        items: [{ per100: { kcal: 379, protein_g: 13 }, grams: 80 }],
      },
      {
        meal: "lunch",
        items: [
          { per100: { kcal: 130, protein_g: 2.7 }, grams: 200 },
          { per100: { kcal: 165, protein_g: 31 }, grams: 150 },
        ],
      },
    ];
    const { perMeal, day } = templateDayTotals(meals);
    expect(perMeal.breakfast).toEqual({ kcal: 303.2, protein_g: 10.4 });
    expect(perMeal.lunch.kcal).toBeCloseTo(507.5, 1);
    expect(day.kcal).toBeCloseTo(303.2 + 507.5, 1);
    expect(day.protein_g).toBeCloseTo(10.4 + 5.4 + 46.5, 1);
  });

  it("plantilla sin comidas → totales vacíos", () => {
    expect(templateDayTotals([])).toEqual({ perMeal: {}, day: {} });
  });
});