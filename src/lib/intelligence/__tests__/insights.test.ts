import { describe, it, expect } from "vitest";
import { buildInsights, type IntelligenceInput, type Insight } from "../insights";
import type { AnalysisSetRow } from "@/lib/training/analysis";

const TODAY = "2026-06-15";

function daysAgo(n: number): string {
  const t = new Date(`${TODAY}T00:00:00Z`).getTime() - n * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

function baseInput(over: Partial<IntelligenceInput> = {}): IntelligenceInput {
  return {
    weightSeries: [],
    phase: null,
    sets: [],
    nutrition: [],
    sleep: [],
    today: TODAY,
    ...over,
  };
}

function setRow(over: Partial<AnalysisSetRow>): AnalysisSetRow {
  return {
    session_id: "s1",
    session_date: daysAgo(1),
    exercise_id: "e1",
    exercise_name: "Press banca",
    primary_muscle: "chest",
    reps: 10,
    weight_kg: 100,
    is_warmup: false,
    ...over,
  };
}

const ids = (insights: Insight[]) => insights.map((i) => i.id);
const byId = (insights: Insight[], id: string) => insights.find((i) => i.id === id);

describe("buildInsights — huecos de datos", () => {
  it("sin ningún dato informa de los 4 huecos, nada más", () => {
    const out = buildInsights(baseInput());
    expect(ids(out).sort()).toEqual(["gap-nutrition", "gap-sleep", "gap-training", "gap-weight"]);
    expect(out.every((i) => i.tone === "info")).toBe(true);
  });

  it("módulo con último registro hace >7 días → hueco", () => {
    const out = buildInsights(
      baseInput({ weightSeries: [{ date: daysAgo(10), weight_kg: 80 }] }),
    );
    expect(byId(out, "gap-weight")?.tone).toBe("info");
    expect(byId(out, "gap-weight")?.detail).toContain(daysAgo(10));
  });
});

describe("buildInsights — peso vs fase", () => {
  const rising = [
    { date: daysAgo(10), weight_kg: 80 },
    { date: daysAgo(9), weight_kg: 80.2 },
    { date: daysAgo(2), weight_kg: 81 },
    { date: daysAgo(1), weight_kg: 81.2 },
  ];

  it("definición con peso subiendo → warn", () => {
    const out = buildInsights(
      baseInput({
        weightSeries: rising,
        phase: { name: "Cut", phase_type: "cutting", start_date: daysAgo(30), end_date: null, target_weight_kg: null, target_kcal: null, target_protein_g: null },
      }),
    );
    expect(byId(out, "weight-vs-phase")?.tone).toBe("warn");
  });

  it("volumen con peso subiendo → good", () => {
    const out = buildInsights(
      baseInput({
        weightSeries: rising,
        phase: { name: "Vol", phase_type: "bulking", start_date: daysAgo(30), end_date: null, target_weight_kg: null, target_kcal: null, target_protein_g: null },
      }),
    );
    expect(byId(out, "weight-vs-phase")?.tone).toBe("good");
  });

  it("distancia al peso objetivo de la fase", () => {
    const out = buildInsights(
      baseInput({
        weightSeries: [{ date: daysAgo(1), weight_kg: 82 }],
        phase: { name: "Cut", phase_type: "cutting", start_date: daysAgo(30), end_date: null, target_weight_kg: 80, target_kcal: null, target_protein_g: null },
      }),
    );
    expect(byId(out, "weight-target")?.detail).toContain("+2.0 kg");
  });
});

describe("buildInsights — volumen de entrenamiento", () => {
  const flatWeeks = (nDaysAgoStart: number, count: number) =>
    Array.from({ length: count }, (_, i) =>
      setRow({ session_id: `s${nDaysAgoStart - i}`, session_date: daysAgo(nDaysAgoStart - i) }),
    );

  it("semana actual a 0 con series la semana pasada → warn", () => {
    // flatWeeks(13, 7): fechas 13..7 días atrás = ventana anterior (7-13 d),
    // semana actual (0-6 d) a cero.
    const out = buildInsights(baseInput({ sets: flatWeeks(13, 7) }));
    expect(byId(out, "volume-drop")?.tone).toBe("warn");
  });

  it("caída ≥40% → warn; subida ≥40% → info", () => {
    // Semana pasada (7-13 días): 10 series; esta semana (0-6 días): 4 → -60%
    const prev = Array.from({ length: 10 }, (_, i) =>
      setRow({ session_id: `p${i}`, session_date: daysAgo(7 + (i % 7)) }),
    );
    const recent = Array.from({ length: 4 }, (_, i) =>
      setRow({ session_id: `r${i}`, session_date: daysAgo(i) }),
    );
    const drop = buildInsights(baseInput({ sets: [...prev, ...recent] }));
    expect(byId(drop, "volume-drop")?.tone).toBe("warn");

    // Invertido: reciente 20, previa 5 → +300% → info
    const prev2 = Array.from({ length: 5 }, (_, i) =>
      setRow({ session_id: `p${i}`, session_date: daysAgo(7 + (i % 7)) }),
    );
    const recent2 = Array.from({ length: 20 }, (_, i) =>
      setRow({ session_id: `r${i}`, session_date: daysAgo(i % 7) }),
    );
    const spike = buildInsights(baseInput({ sets: [...prev2, ...recent2] }));
    expect(byId(spike, "volume-spike")?.tone).toBe("info");
  });
});

describe("buildInsights — estancamiento y PRs", () => {
  it("8 días planos → warn de estancamiento; PR reciente → good", () => {
    const flat = Array.from({ length: 8 }, (_, i) =>
      setRow({ session_id: `s${i}`, session_date: daysAgo(7 - i) }),
    );
    const out = buildInsights(baseInput({ sets: flat }));
    expect(byId(out, "stalls")?.tone).toBe("warn");
    expect(byId(out, "prs")?.tone).toBe("good");
    expect(byId(out, "prs")?.detail).toContain("Press banca");
  });
});

describe("buildInsights — proteína y sueño", () => {
  it("proteína media 7d muy por debajo del objetivo → bad; cerca → good", () => {
    const phase = { name: "Cut", phase_type: "cutting", start_date: daysAgo(30), end_date: null, target_weight_kg: null, target_kcal: null, target_protein_g: 150 };
    const lowNutrition = Array.from({ length: 5 }, (_, i) => ({ date: daysAgo(i), kcal: 2000, protein_g: 100 }));
    const low = buildInsights(baseInput({ nutrition: lowNutrition, phase }));
    expect(byId(low, "protein")?.tone).toBe("bad"); // 100/150 = 67%

    const highNutrition = Array.from({ length: 5 }, (_, i) => ({ date: daysAgo(i), kcal: 2400, protein_g: 140 }));
    const high = buildInsights(baseInput({ nutrition: highNutrition, phase }));
    expect(byId(high, "protein")?.tone).toBe("good"); // 93%
  });

  it("sueño 7d ≥15% por debajo de la media 30d → warn", () => {
    const sleep = [
      // últimos 7 días: 5 h
      ...Array.from({ length: 7 }, (_, i) => ({ date: daysAgo(i), hours: 5 })),
      // días 8-30: 8 h
      ...Array.from({ length: 23 }, (_, i) => ({ date: daysAgo(7 + i), hours: 8 })),
    ];
    const out = buildInsights(baseInput({ sleep }));
    expect(byId(out, "sleep-drop")?.tone).toBe("warn");
  });

  it("sueño estable no genera warn", () => {
    const sleep = Array.from({ length: 30 }, (_, i) => ({ date: daysAgo(i), hours: 7.5 }));
    const out = buildInsights(baseInput({ sleep }));
    expect(byId(out, "sleep-drop")).toBeUndefined();
  });
});