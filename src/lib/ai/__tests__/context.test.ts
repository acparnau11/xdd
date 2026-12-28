import { describe, it, expect } from "vitest";
import { buildSportContext, type SportContextInput } from "../context";
import type { AnalysisSetRow } from "@/lib/training/analysis";
import type { Insight } from "@/lib/intelligence/insights";

const TODAY = "2026-06-15";

function daysAgo(n: number): string {
  return new Date(new Date(`${TODAY}T00:00:00Z`).getTime() - n * 86400000).toISOString().slice(0, 10);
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

function emptyInput(over: Partial<SportContextInput> = {}): SportContextInput {
  return {
    today: TODAY,
    profile: null,
    phase: null,
    weights: [],
    nutrition: [],
    sets: [],
    sleep: [],
    recovery: [],
    insights: [],
    ...over,
  };
}

describe("buildSportContext — honestidad con datos ausentes", () => {
  it("sin ningún dato declara cada sección como vacía, sin inventar nada", () => {
    const out = buildSportContext(emptyInput());
    expect(out).toContain("Sin dato (el usuario no ha completado su perfil)");
    expect(out).toContain("Sin fase activa");
    expect(out).toContain("PESO (últimos 90 días):\n- Sin registros.");
    expect(out).toContain("NUTRICIÓN (últimos 30 días):\n- Sin registros.");
    expect(out).toContain("ENTRENAMIENTO (últimos 28 días):\n- Sin series registradas.");
    expect(out).toContain("SUEÑO Y RECUPERACIÓN");
    expect(out).toContain("Sin registros.");
  });

  it("es determinista: mismas entradas → mismo texto", () => {
    const input = emptyInput({
      weights: [{ date: daysAgo(10), weight_kg: 80 }, { date: TODAY, weight_kg: 81 }],
    });
    expect(buildSportContext(input)).toBe(buildSportContext(emptyInput({
      weights: [{ date: daysAgo(10), weight_kg: 80 }, { date: TODAY, weight_kg: 81 }],
    })));
  });
});

describe("buildSportContext — perfil y fase", () => {
  it("calcula la edad desde birth_date y muestra los campos nulos como 'sin dato'", () => {
    const out = buildSportContext(
      emptyInput({
        profile: {
          sex: "male",
          birth_date: "1990-06-15",
          height_cm: 180,
          current_weight_kg: 82.5,
          target_weight_kg: null,
          body_fat_pct: null,
          training_years: null,
          training_days_per_week: 4,
          activity_level: null,
        },
      }),
    );
    expect(out).toContain("Sexo: male");
    expect(out).toContain("edad: 36 años");
    expect(out).toContain("180 cm");
    expect(out).toContain("82.5 kg");
    expect(out).toContain("peso objetivo: sin dato");
    expect(out).toContain("Grasa corporal: sin dato");
  });

  it("muestra la fase activa con sus objetivos", () => {
    const out = buildSportContext(
      emptyInput({
        phase: {
          name: "Volumen limpio",
          phase_type: "bulking",
          start_date: daysAgo(30),
          end_date: null,
          target_weight_kg: 85,
          target_kcal: 2800,
          target_protein_g: 160,
        },
      }),
    );
    expect(out).toContain("Volumen limpio (tipo: bulking)");
    expect(out).toContain("sin fin");
    expect(out).toContain("85.0 kg");
    expect(out).toContain("kcal 2800");
    expect(out).toContain("proteína 160 g");
  });
});

describe("buildSportContext — peso", () => {
  it("resume registros, cambio y ritmo semanal", () => {
    const out = buildSportContext(
      emptyInput({
        weights: [
          { date: daysAgo(14), weight_kg: 80 },
          { date: daysAgo(7), weight_kg: 80.5 },
          { date: TODAY, weight_kg: 81 },
        ],
      }),
    );
    expect(out).toContain("3 registros");
    expect(out).toContain("último: 81.0 kg el 2026-06-15");
    expect(out).toContain("+1.00 kg en 14 días");
    expect(out).toContain("+0.50/kg por semana");
    expect(out).toContain("Media últimos 7 días");
  });
});

describe("buildSportContext — entrenamiento", () => {
  it("agrega tonnage y series efectivas excluyendo warmups, y lista músculos", () => {
    const out = buildSportContext(
      emptyInput({
        sets: [
          setRow({ session_id: "s1", session_date: daysAgo(2), reps: 10, weight_kg: 100, primary_muscle: "chest", is_warmup: false }),
          setRow({ session_id: "s1", session_date: daysAgo(2), reps: 10, weight_kg: 100, primary_muscle: "chest", is_warmup: true }),
          setRow({ session_id: "s2", session_date: daysAgo(1), reps: 8, weight_kg: 120, primary_muscle: "back", is_warmup: false }),
          setRow({ session_id: "s3", session_date: daysAgo(60), reps: 5, weight_kg: 140, primary_muscle: "legs", is_warmup: false }),
        ],
      }),
    );
    // s3 (60 días) queda fuera de la ventana de 28 días
    expect(out).toContain("2 sesiones con series");
    expect(out).toContain("2 series efectivas"); // el warmup no cuenta
    expect(out).toContain("1960 kg"); // tonnage total 10*100 + 8*120
    expect(out).toContain("chest (1 sesiones)");
    expect(out).toContain("back (1 sesiones)");
    expect(out).not.toContain("legs");
  });
});

describe("buildSportContext — sueño, recuperación e insights", () => {
  it("resume sueño y recuperación de las ventanas correctas", () => {
    const out = buildSportContext(
      emptyInput({
        sleep: [
          { date: daysAgo(1), hours: 8 },
          { date: daysAgo(2), hours: 6 },
          { date: daysAgo(45), hours: 9 }, // fuera de 30 días
          { date: daysAgo(3), hours: null }, // sin dato de horas
        ],
        recovery: [
          { date: daysAgo(1), hrv_ms: 60, fatigue: 3, soreness: 2, stress: 2 },
          { date: daysAgo(2), hrv_ms: 70, fatigue: 2, soreness: 1, stress: 1 },
        ],
      }),
    );
    expect(out).toContain("media 7.0 h (2 noches)"); // el null y el de 45 días no cuentan
    expect(out).toContain("score medio");
    expect(out).toContain("HRV media 65 ms");
  });

  it("incluye como máximo 8 insights y los declara", () => {
    const insights: Insight[] = Array.from({ length: 12 }, (_, i) => ({
      id: `i${i}`,
      tone: "info",
      title: `Título ${i}`,
      detail: "detalle",
    }));
    const out = buildSportContext(emptyInput({ insights }));
    expect(out).toContain("8 de 12");
    expect(out).toContain("[info] Título 0");
    expect(out).not.toContain("Título 11");
  });
});