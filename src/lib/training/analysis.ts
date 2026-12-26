/**
 * Núcleo del análisis de entrenamiento: progresión de cargas, récords
 * personales y comparación entre bloques (fases del planificador).
 *
 * Funciones puras con tests en __tests__/analysis.test.ts.
 * Filosofía de datos del proyecto:
 *  - Solo se analizan series efectivas (no calentamiento, reps>0, peso>0).
 *  - El 1RM es estimación Epley: fiable hasta ~12 reps; se marca reliable.
 *  - Con datos insuficientes se afirma "insuficiente", nunca se inventa tendencia.
 */
import {
  estimate1RM,
  detectStall,
} from "@/lib/calculations/strength";

/** Serie tal como llega de la BD (nullable donde la BD es nullable). */
export interface AnalysisSetRow {
  session_id: string;
  session_date: string; // fecha de entrenamiento (YYYY-MM-DD)
  exercise_id: string;
  exercise_name: string;
  primary_muscle: string;
  reps: number | null;
  weight_kg: number | null;
  is_warmup: boolean;
}

export interface PhaseInfo {
  id: string;
  name: string;
  phase_type: string;
  start_date: string;
  end_date: string | null;
}

function isWorking(s: AnalysisSetRow): boolean {
  return !s.is_warmup && (s.reps ?? 0) > 0 && (s.weight_kg ?? 0) > 0;
}

function daysInRange(start: string, end: string): number {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

// ---------------------------------------------------------------------------
// Progresión + PR por ejercicio
// ---------------------------------------------------------------------------

export interface ExerciseProgress {
  exercise_id: string;
  name: string;
  muscle: string;
  /** Sesiones distintas con al menos una serie no-calentamiento del ejercicio */
  sessions: number;
  /** Series efectivas (no warmup, reps>0, peso>0) */
  effectiveSets: number;
  firstDate: string;
  lastDate: string;
  bestE1rm: { oneRm: number; reliable: boolean };
  /** Fecha (session_date) de la serie con mejor e1RM; null si no hay datos */
  bestE1rmDate: string | null;
  heaviest: { weight_kg: number; reps: number; date: string } | null;
  maxReps: { reps: number; weight_kg: number; date: string } | null;
  /** Mejor e1RM por día, en orden cronológico (mismo día = misma sesión lógica) */
  sessionBests: { date: string; oneRm: number }[];
  /** detectStall sobre los sessionBests (requiere >= 8 puntos para afirmar) */
  stall: { stalled: boolean; recentAvg: number; previousAvg: number };
}

/**
 * Analiza todas las series: por ejercicio, PRs + progresión por día.
 * Orden de salida: más series efectivas primero (desempate alfabético).
 */
export function analyzeExercises(rows: AnalysisSetRow[]): ExerciseProgress[] {
  const byEx = new Map<
    string,
    { name: string; muscle: string; sessionIds: Set<string>; sets: AnalysisSetRow[] }
  >();
  for (const r of rows) {
    const e =
      byEx.get(r.exercise_id) ??
      { name: r.exercise_name, muscle: r.primary_muscle, sessionIds: new Set<string>(), sets: [] };
    e.sets.push(r);
    // Una sesión cuenta como "visitada" si tiene series no-calentamiento del
    // ejercicio; un session warmup-only no suma (coherente con "solo se
    // analizan series efectivas").
    if (!r.is_warmup) e.sessionIds.add(r.session_id);
    byEx.set(r.exercise_id, e);
  }

  const out: ExerciseProgress[] = [];
  for (const [exercise_id, e] of byEx) {
    const working = e.sets.filter(isWorking);

    // Mejor e1RM por día de entrenamiento
    const dayBest = new Map<string, number>();
    let bestE1rm = { oneRm: 0, reliable: false };
    let bestE1rmDate: string | null = null;
    let heaviest: ExerciseProgress["heaviest"] = null;
    let maxReps: ExerciseProgress["maxReps"] = null;

    for (const s of working) {
      const weight = s.weight_kg ?? 0;
      const reps = s.reps ?? 0;
      const est = estimate1RM(weight, reps);
      const cur = dayBest.get(s.session_date) ?? 0;
      if (est.oneRm > cur) dayBest.set(s.session_date, est.oneRm);
      if (est.oneRm > bestE1rm.oneRm) {
        bestE1rm = est;
        bestE1rmDate = s.session_date;
      }
      if (!heaviest || weight > heaviest.weight_kg) {
        heaviest = { weight_kg: weight, reps, date: s.session_date };
      }
      if (!maxReps || reps > maxReps.reps) {
        maxReps = { reps, weight_kg: weight, date: s.session_date };
      }
    }

    const dates = [...dayBest.keys()].sort();
    const sessionBests = dates.map((date) => ({
      date,
      oneRm: Math.round(dayBest.get(date)! * 10) / 10,
    }));
    const stall = detectStall(sessionBests.map((x) => x.oneRm));

    out.push({
      exercise_id,
      name: e.name,
      muscle: e.muscle,
      sessions: e.sessionIds.size,
      effectiveSets: working.length,
      firstDate: dates[0] ?? "",
      lastDate: dates[dates.length - 1] ?? "",
      bestE1rm,
      bestE1rmDate,
      heaviest,
      maxReps,
      sessionBests,
      stall,
    });
  }

  out.sort((a, b) => b.effectiveSets - a.effectiveSets || a.name.localeCompare(b.name));
  return out;
}

// ---------------------------------------------------------------------------
// Comparación entre bloques (fases del planificador)
// ---------------------------------------------------------------------------

export interface BlockSummary {
  phase_id: string;
  name: string;
  phase_type: string;
  start: string;
  end: string | null;
  /** Días del bloque (>=1); end null → abierto hasta hoy */
  days: number;
  sessions: number;
  effectiveSets: number;
  tonnage: number;
  weeks: number;
  weeklySets: number;
  weeklyTonnage: number;
}

/**
 * Resumen por fase: solo sesiones cuya session_date cae en [start, end]
 * (end null = abierto). Una sesión que solape dos fases cuenta en ambas
 * (así lo definen los datos del usuario; se documenta, no se oculta).
 */
export function compareBlocks(phases: PhaseInfo[], rows: AnalysisSetRow[]): BlockSummary[] {
  const today = new Date().toISOString().slice(0, 10);
  return phases.map((p) => {
    const end = p.end_date ?? today;
    const inBlock = rows.filter(
      (r) => r.session_date >= p.start_date && r.session_date <= end,
    );
    const working = inBlock.filter(isWorking);
    const dates = new Set(inBlock.map((r) => r.session_date));
    const tonnage = working.reduce((acc, s) => acc + (s.reps ?? 0) * (s.weight_kg ?? 0), 0);
    const days = daysInRange(p.start_date, end);
    const weeks = Math.max(1, days / 7);
    return {
      phase_id: p.id,
      name: p.name,
      phase_type: p.phase_type,
      start: p.start_date,
      end: p.end_date,
      days,
      sessions: dates.size,
      effectiveSets: working.length,
      tonnage,
      weeks,
      weeklySets: Math.round((working.length / weeks) * 10) / 10,
      weeklyTonnage: Math.round((tonnage / weeks) * 10) / 10,
    };
  });
}

export interface ExerciseBlockDelta {
  exercise_id: string;
  name: string;
  muscle: string;
  /** En orden cronológico de inicio de fase */
  perBlock: { phase_id: string; name: string; start: string; bestOneRm: number; sets: number }[];
  /** Cambio % del primer al último bloque con datos; null si <2 bloques o base 0 */
  changePct: number | null;
}

/**
 * Solo ejercicios presentes en >= 2 fases. bestOneRm por bloque = mejor
 * e1RM estimado (Epley) de sus series efectivas dentro del bloque.
 */
export function compareExerciseAcrossBlocks(
  phases: PhaseInfo[],
  rows: AnalysisSetRow[],
): ExerciseBlockDelta[] {
  const today = new Date().toISOString().slice(0, 10);
  const ordered = [...phases].sort((a, b) => a.start_date.localeCompare(b.start_date));
  const byEx = new Map<
    string,
    { name: string; muscle: string; perBlock: Map<string, { best: number; sets: number }> }
  >();

  for (const r of rows) {
    if (!isWorking(r)) continue;
    const est = estimate1RM(r.weight_kg ?? 0, r.reps ?? 0);
    for (const p of ordered) {
      // Fase abierta = hasta hoy (misma semántica que compareBlocks).
      const end = p.end_date ?? today;
      if (r.session_date < p.start_date || r.session_date > end) continue;
      const e =
        byEx.get(r.exercise_id) ??
        { name: r.exercise_name, muscle: r.primary_muscle, perBlock: new Map() };
      const b = e.perBlock.get(p.id) ?? { best: 0, sets: 0 };
      if (est.oneRm > b.best) b.best = est.oneRm;
      b.sets += 1;
      e.perBlock.set(p.id, b);
      byEx.set(r.exercise_id, e);
    }
  }

  const out: ExerciseBlockDelta[] = [];
  for (const [exercise_id, e] of byEx) {
    if (e.perBlock.size < 2) continue;
    const perBlock = ordered
      .filter((p) => e.perBlock.has(p.id))
      .map((p) => {
        const b = e.perBlock.get(p.id)!;
        return {
          phase_id: p.id,
          name: p.name,
          start: p.start_date,
          bestOneRm: Math.round(b.best * 10) / 10,
          sets: b.sets,
        };
      });
    const first = perBlock[0].bestOneRm;
    const last = perBlock[perBlock.length - 1].bestOneRm;
    out.push({
      exercise_id,
      name: e.name,
      muscle: e.muscle,
      perBlock,
      changePct: first > 0 ? Math.round(((last - first) / first) * 1000) / 10 : null,
    });
  }

  out.sort((a, b) => a.muscle.localeCompare(b.muscle) || a.name.localeCompare(b.name));
  return out;
}