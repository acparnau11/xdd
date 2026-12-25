import { describe, it, expect } from "vitest";
import {
  mifflinStJeor,
  katchMcArdleBmr,
  calculateTdee,
  calculateMacros,
  expectedWeeklyChangeKg,
  movingAverage,
} from "../nutrition";

describe("mifflinStJeor", () => {
  it("hombre 80kg, 180cm, 30 años => 10*80+6.25*180-5*30+5 = 1780", () => {
    expect(mifflinStJeor({ weightKg: 80, heightCm: 180, ageYears: 30, sex: "male" })).toBe(1780);
  });
  it("mujer 60kg, 165cm, 25 años => 10*60+6.25*165-5*25-161 = 1345.25", () => {
    expect(mifflinStJeor({ weightKg: 60, heightCm: 165, ageYears: 25, sex: "female" })).toBe(1345.25);
  });
});

describe("katchMcArdleBmr", () => {
  it("80kg al 15% grasa => MLG=68 => 370+21.6*68 = 1838.8", () => {
    expect(katchMcArdleBmr(80, 15)).toBeCloseTo(1838.8, 1);
  });
});

describe("calculateTdee", () => {
  it("moderate (1.55) sobre 1780 => 2759", () => {
    expect(calculateTdee(1780, "moderate")).toBeCloseTo(2759, 0);
  });
});

describe("calculateMacros", () => {
  it("2500 kcal, 80kg, 2.2 g/kg proteína y 1 g/kg grasa => carbs = resto", () => {
    const r = calculateMacros(2500, 80, { proteinGperKgBodyweight: 2.2, fatGperKgBodyweight: 1 });
    expect(r.proteinG).toBe(176);
    expect(r.fatG).toBe(80);
    // 2500 - (176*4 + 80*9) = 2500 - 1424 = 1076 => 269 carbs
    expect(r.carbsG).toBe(269);
    expect(r.kcal).toBe(r.proteinG * 4 + r.carbsG * 4 + r.fatG * 9);
  });
  it("nunca produce carbs negativos", () => {
    const r = calculateMacros(1200, 100, { proteinGperKgBodyweight: 3, fatGperKgBodyweight: 1.2 });
    expect(r.carbsG).toBeGreaterThanOrEqual(0);
  });
});

describe("expectedWeeklyChangeKg", () => {
  it("déficit de 500 kcal/día => -0.4545 kg/semana", () => {
    expect(expectedWeeklyChangeKg(-500)).toBeCloseTo(-0.4545, 3);
  });
  it("déficit diario de 1100 kcal => 1 kg/semana (1100*7/7700)", () => {
    expect(expectedWeeklyChangeKg(1100)).toBeCloseTo(1, 6);
  });
});

describe("movingAverage", () => {
  const series = [
    { date: "2027-01-01", value: 80 },
    { date: "2027-01-02", value: 81 },
    { date: "2027-01-03", value: 79 },
    { date: "2027-01-04", value: 80 },
  ];
  it("media de 7 días con menos de 7 puntos usa ventana completa", () => {
    const ma = movingAverage(series, 7);
    expect(ma).toHaveLength(4);
    expect(ma[3].value).toBe(80);
  });
  it("ventana deslizante correcta", () => {
    const ma = movingAverage(series, 2);
    expect(ma[1].value).toBe(80.5); // (80+81)/2
    expect(ma[2].value).toBe(80); // (81+79)/2
  });
});