import { describe, it, expect } from "vitest";
import { buildReport } from "../aggregate";

const period = { start: "2027-01-01", end: "2027-01-31" };

describe("buildReport", () => {
  it("sin datos: todos los huecos van a data_gaps y nada se inventa", () => {
    const r = buildReport({
      period,
      weights: [],
      nutrition: [],
      sessions: [],
      sleep: [],
      recovery: [],
      cardio: [],
      steps: [],
    });
    expect(r.measured_facts).toHaveLength(0);
    expect(r.data_gaps.length).toBeGreaterThanOrEqual(4);
    expect(r.hypotheses).toHaveLength(0);
  });

  it("peso: hechos medidos con cambio real y tendencia cuando hay >=7 registros", () => {
    const weights = Array.from({ length: 10 }, (_, i) => ({
      date: `2027-01-${String(i + 1).padStart(2, "0")}`,
      kg: 80 + i * 0.1, // +0.9 kg en 31 días
    }));
    const r = buildReport({
      period, weights, nutrition: [], sessions: [], sleep: [], recovery: [], cardio: [], steps: [],
    });
    const pesoFact = r.measured_facts.find((f) => f.startsWith("Peso:"));
    expect(pesoFact).toContain("de 80.00 kg a 80.90 kg");
    expect(pesoFact).toContain("+0.90 kg");
    expect(r.trends.some((t) => t.includes("kg/semana"))).toBe(true);
  });

  it("sueño bajo genera hipótesis y recomendación", () => {
    const sleep = Array.from({ length: 20 }, (_, i) => ({
      date: `2027-01-${String(i + 1).padStart(2, "0")}`,
      hours: 5.5,
    }));
    const r = buildReport({
      period, weights: [], nutrition: [], sessions: [], sleep, recovery: [], cardio: [], steps: [],
    });
    expect(r.hypotheses.some((h) => h.includes("sueño"))).toBe(true);
    expect(r.recommendations.some((rec) => rec.includes("sueño"))).toBe(true);
  });

  it("adherencia nutricional: porcentaje correcto de días registrados", () => {
    const nutrition = Array.from({ length: 22 }, (_, i) => ({
      date: `2027-01-${String(i + 1).padStart(2, "0")}`,
      kcal: 2500, protein_g: 160, carbs_g: 250, fat_g: 70,
    }));
    const r = buildReport({
      period, weights: [], nutrition, sessions: [], sleep: [], recovery: [], cardio: [], steps: [],
    });
    // 22/31 días = 71%
    expect(r.measured_facts.some((f) => f.includes("71%"))).toBe(true);
  });

  it("ritmo agresivo (>1 kg/semana) dispara hipótesis de revisión", () => {
    // Periodo de 14 días: -3 kg => -1.5 kg/semana (agresivo)
    const shortPeriod = { start: "2027-01-01", end: "2027-01-14" };
    const weights = Array.from({ length: 8 }, (_, i) => ({
      date: `2027-01-${String(i * 2 + 1).padStart(2, "0")}`,
      kg: 85 - i * (3 / 7),
    }));
    const r = buildReport({
      period: shortPeriod, weights, nutrition: [], sessions: [], sleep: [], recovery: [], cardio: [], steps: [],
    });
    expect(r.hypotheses.some((h) => h.includes("agresivo"))).toBe(true);
  });

  it("separa niveles: hechos no se mezclan con hipótesis", () => {
    const r = buildReport({
      period,
      weights: [{ date: "2027-01-01", kg: 80 }, { date: "2027-01-15", kg: 79 }],
      nutrition: [], sessions: [], sleep: [], recovery: [], cardio: [], steps: [],
    });
    for (const f of r.measured_facts) expect(f).not.toContain("Hipótesis");
    for (const h of r.hypotheses) expect(h).toContain("Hipótesis");
  });
});