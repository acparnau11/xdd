import { describe, it, expect } from "vitest";
import {
  analyzeExercises,
  compareBlocks,
  compareExerciseAcrossBlocks,
  type AnalysisSetRow,
  type PhaseInfo,
} from "../analysis";

function row(over: Partial<AnalysisSetRow>): AnalysisSetRow {
  return {
    session_id: "s1",
    session_date: "2027-01-01",
    exercise_id: "e1",
    exercise_name: "Press banca",
    primary_muscle: "chest",
    reps: 10,
    weight_kg: 100,
    is_warmup: false,
    ...over,
  };
}

describe("analyzeExercises", () => {
  it("vacío → []", () => {
    expect(analyzeExercises([])).toEqual([]);
  });

  it("excluye warmup y series incompletas de los PR", () => {
    const rows = [
      row({ session_id: "s1", reps: 5, weight_kg: 200, is_warmup: true }),
      row({ session_id: "s2", reps: 10, weight_kg: 100 }),
      row({ session_id: "s3", reps: 0, weight_kg: 150 }),
      row({ session_id: "s4", reps: 8, weight_kg: 110 }),
    ];
    const [p] = analyzeExercises(rows);
    expect(p.effectiveSets).toBe(2);
    expect(p.sessions).toBe(3); // 4 session_ids, pero s3 cuenta como sesión visitada
    // mejor e1RM: 110×8 => 139.3 > 100×10 => 133.3
    expect(p.bestE1rm.oneRm).toBeCloseTo(139.3, 1);
    expect(p.heaviest).toMatchObject({ weight_kg: 110, reps: 8 });
    expect(p.maxReps).toMatchObject({ reps: 10, weight_kg: 100 });
  });

  it("sessionBests cronológico con un punto por día (mejor e1RM del día)", () => {
    const rows = [
      row({ session_id: "s2", session_date: "2027-01-02", reps: 8, weight_kg: 110 }),
      row({ session_id: "s1", session_date: "2027-01-01", reps: 10, weight_kg: 100 }),
      row({ session_id: "s3", session_date: "2027-01-01", reps: 12, weight_kg: 90 }),
    ];
    const [p] = analyzeExercises(rows);
    expect(p.sessionBests.map((x) => x.date)).toEqual(["2027-01-01", "2027-01-02"]);
    // 90×12 => 126 vs 100×10 => 133.3 (mismo día gana el mayor)
    expect(p.sessionBests[0].oneRm).toBeCloseTo(133.3, 1);
    expect(p.firstDate).toBe("2027-01-01");
    expect(p.lastDate).toBe("2027-01-02");
  });

  it("detecta estancamiento con >=8 días planos y no lo afirma con datos insuficientes", () => {
    const flat = Array.from({ length: 8 }, (_, i) =>
      row({ session_id: `s${i}`, session_date: `2027-01-${String(i + 1).padStart(2, "0")}`, reps: 10, weight_kg: 100 }),
    );
    expect(analyzeExercises(flat)[0].stall.stalled).toBe(true);

    const few = flat.slice(0, 5);
    expect(analyzeExercises(few)[0].stall.stalled).toBe(false);
  });

  it("ordena por series efectivas desc y agrupa ejercicios", () => {
    const rows = [
      row({ exercise_id: "e1" }),
      row({ exercise_id: "e2", exercise_name: "Sentadilla", primary_muscle: "legs" }),
      row({ exercise_id: "e2", exercise_name: "Sentadilla", primary_muscle: "legs" }),
      row({ exercise_id: "e2", exercise_name: "Sentadilla", primary_muscle: "legs" }),
    ];
    const out = analyzeExercises(rows);
    expect(out.map((p) => p.name)).toEqual(["Sentadilla", "Press banca"]);
  });
});

describe("compareBlocks", () => {
  // Fechas pasadas a propósito: la fase abierta (end null) se cierra en
  // "hoy", así que el fixture debe vivir en el pasado para no caducar.
  const phases: PhaseInfo[] = [
    { id: "p1", name: "Volumen", phase_type: "bulking", start_date: "2026-01-01", end_date: "2026-01-31" },
    { id: "p2", name: "Definición", phase_type: "cutting", start_date: "2026-02-01", end_date: null },
  ];
  const rows = [
    row({ session_id: "s1", session_date: "2026-01-15", reps: 10, weight_kg: 100 }),
    row({ session_id: "s2", session_date: "2026-02-10", reps: 8, weight_kg: 110 }),
    row({ session_id: "s3", session_date: "2026-02-10", is_warmup: true, reps: 5, weight_kg: 60 }),
  ];

  it("asigna sesiones por rango de fechas y normaliza por semana", () => {
    const blocks = compareBlocks(phases, rows);
    expect(blocks[0]).toMatchObject({ phase_id: "p1", sessions: 1, effectiveSets: 1 });
    expect(blocks[0].tonnage).toBe(1000);
    expect(blocks[1].sessions).toBe(1);
    expect(blocks[1].effectiveSets).toBe(1); // warmup excluido
    // bloque cerrado de 31 días => ~4.43 semanas
    expect(blocks[0].weeklySets).toBeCloseTo(1 / (31 / 7), 1);
  });

  it("fase abierta (end null) cuenta hasta hoy", () => {
    const blocks = compareBlocks(phases, rows);
    expect(blocks[1].end).toBeNull();
    expect(blocks[1].days).toBeGreaterThanOrEqual(1);
  });

  it("sin fases → []", () => {
    expect(compareBlocks([], rows)).toEqual([]);
  });
});

describe("compareExerciseAcrossBlocks", () => {
  it("solo ejercicios con >=2 bloques; changePct primer→último", () => {
    const phases: PhaseInfo[] = [
      { id: "p1", name: "A", phase_type: "bulking", start_date: "2027-01-01", end_date: "2027-01-31" },
      { id: "p2", name: "B", phase_type: "cutting", start_date: "2027-02-01", end_date: "2027-02-28" },
    ];
    const rows = [
      // e1 en ambos bloques: 100×10 (133.3) → 110×10 (146.7)
      row({ session_id: "s1", session_date: "2027-01-15", reps: 10, weight_kg: 100 }),
      row({ session_id: "s2", session_date: "2027-02-15", reps: 10, weight_kg: 110 }),
      // e2 solo en un bloque → excluido
      row({ exercise_id: "e2", exercise_name: "Peso muerto", primary_muscle: "back", session_id: "s3", session_date: "2027-01-10" }),
    ];
    const out = compareExerciseAcrossBlocks(phases, rows);
    expect(out).toHaveLength(1);
    expect(out[0].perBlock.map((b) => b.bestOneRm)).toHaveLength(2);
    expect(out[0].changePct).toBeCloseTo(((146.7 - 133.3) / 133.3) * 100, 0);
  });

  it("warmup no puntúa en ningún bloque", () => {
    const phases: PhaseInfo[] = [
      { id: "p1", name: "A", phase_type: "custom", start_date: "2027-01-01", end_date: "2027-01-31" },
      { id: "p2", name: "B", phase_type: "custom", start_date: "2027-02-01", end_date: null },
    ];
    const rows = [
      row({ session_id: "s1", session_date: "2027-01-15", reps: 10, weight_kg: 100 }),
      row({ session_id: "s2", session_date: "2027-02-15", is_warmup: true, reps: 20, weight_kg: 200 }),
    ];
    const out = compareExerciseAcrossBlocks(phases, rows);
    expect(out).toHaveLength(0); // e1 queda con 1 bloque válido → excluido
  });
});