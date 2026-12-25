import { describe, it, expect } from "vitest";
import {
  estimate1RM,
  best1RM,
  totalTonnage,
  effectiveSetsByMuscle,
  detectStall,
} from "../strength";

describe("estimate1RM (Epley)", () => {
  it("100kg x 10 => 133.3", () => {
    expect(estimate1RM(100, 10).oneRm).toBeCloseTo(133.3, 1);
  });
  it("marco no fiable por encima de 12 reps", () => {
    expect(estimate1RM(100, 15).reliable).toBe(false);
    expect(estimate1RM(100, 8).reliable).toBe(true);
  });
  it("reps 0 o peso 0 => 0", () => {
    expect(estimate1RM(100, 0).oneRm).toBe(0);
  });
});

describe("best1RM", () => {
  it("elige la mejor serie e ignora calentamientos", () => {
    const sets = [
      { reps: 10, weightKg: 100 },
      { reps: 5, weightKg: 120, isWarmup: true },
      { reps: 8, weightKg: 110 },
    ];
    expect(best1RM(sets).oneRm).toBeCloseTo(139.3, 1); // 110*(1+8/30)=139.3 > 100*(1+10/30)=133.3
  });
});

describe("totalTonnage", () => {
  it("suma reps*peso excluyendo warmup", () => {
    expect(
      totalTonnage([
        { reps: 10, weightKg: 100 },
        { reps: 10, weightKg: 100, isWarmup: true },
        { reps: 8, weightKg: 80 },
      ]),
    ).toBe(1640);
  });
});

describe("effectiveSetsByMuscle", () => {
  it("agrupa por músculo", () => {
    const out = effectiveSetsByMuscle([
      { muscle: "chest", sets: [{ reps: 10, weightKg: 60 }, { reps: 10, weightKg: 60 }] },
      { muscle: "back", sets: [{ reps: 10, weightKg: 70, isWarmup: true }, { reps: 8, weightKg: 80 }] },
    ]);
    expect(out.chest).toBe(2);
    expect(out.back).toBe(1);
  });
});

describe("detectStall", () => {
  it("detecta estancamiento con 8 sesiones planas", () => {
    const flat = Array(8).fill(100);
    expect(detectStall(flat, 4).stalled).toBe(true);
  });
  it("no detecta estancamiento con progreso claro", () => {
    const rising = [100, 102, 104, 106, 110, 114, 118, 122];
    expect(detectStall(rising, 4).stalled).toBe(false);
  });
  it("con datos insuficientes no afirma estancamiento", () => {
    expect(detectStall([100, 101], 4).stalled).toBe(false);
  });
});