/**
 * Núcleo puro de Performance Intelligence: cruza peso, entrenamiento,
 * nutrición y sueño en reglas transparentes (sin IA, sin inventos).
 *
 * Filosofía del proyecto:
 *  - Toda regla tiene umbral de datos mínimos; si no hay datos, no se afirma.
 *  - Las referencias son contra el histórico del propio usuario o contra los
 *    objetivos de la fase activa del planificador — nunca contra valores
 *    universales inventados.
 */
import { analyzeExercises, type AnalysisSetRow } from "@/lib/training/analysis";

export type InsightTone = "good" | "warn" | "bad" | "info";

export interface Insight {
  id: string;
  tone: InsightTone;
  title: string;
  detail: string;
}

export interface PhaseSnapshot {
  name: string;
  phase_type: string;
  start_date: string;
  end_date: string | null;
  target_weight_kg: number | null;
  target_kcal: number | null;
  target_protein_g: number | null;
}

export interface IntelligenceInput {
  /** Registros de peso en orden cronológico (cualquier periodo). */
  weightSeries: { date: string; weight_kg: number }[];
  /** Fase activa (hoy dentro de su rango) o null. */
  phase: PhaseSnapshot | null;
  /** Series de entrenamiento de las últimas ~8 semanas (filas de análisis). */
  sets: AnalysisSetRow[];
  /** Ingestas de los últimos 30 días. */
  nutrition: { date: string; kcal: number; protein_g: number }[];
  /** Sueño de los últimos 30 días (horas; null = sin dato de horas). */
  sleep: { date: string; hours: number | null }[];
  /** Fecha de hoy (YYYY-MM-DD) — inyectada para testabilidad. */
  today: string;
}

const DAY = 86400000;

function toTime(date: string): number {
  return new Date(`${date}T00:00:00Z`).getTime();
}

function avg(xs: number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Media de valores cuyo date cae en los `days` días terminando en `today`. */
function windowAvg(
  rows: { date: string; value: number | null }[],
  today: string,
  days: number,
): { value: number; count: number } {
  const from = toTime(today) - (days - 1) * DAY;
  const vals = rows
    .filter((r) => r.value != null && toTime(r.date) >= from && toTime(r.date) <= toTime(today))
    .map((r) => r.value as number);
  return { value: avg(vals), count: vals.length };
}

function daysSince(date: string, today: string): number {
  return Math.max(0, Math.round((toTime(today) - toTime(date)) / DAY));
}

const TONE_ORDER: Record<InsightTone, number> = { bad: 0, warn: 1, good: 2, info: 3 };

/**
 * Construye la lista de insights. Orden: severidad (bad → info).
 * Cada insight trae su detalle con números reales; sin datos no hay afirmación.
 */
export function buildInsights(input: IntelligenceInput): Insight[] {
  const out: Insight[] = [];
  const { today, phase } = input;

  // --- 1) Tendencia de peso (7d vs 7d anteriores) -------------------------
  const wRows = input.weightSeries.map((w) => ({ date: w.date, value: w.weight_kg }));
  const recent7 = windowAvg(wRows, today, 7);
  const prev7From = toTime(today) - 13 * DAY;
  const prev7To = toTime(today) - 7 * DAY;
  const prev7Vals = input.weightSeries
    .filter((w) => {
      const t = toTime(w.date);
      return t >= prev7From && t <= prev7To;
    })
    .map((w) => w.weight_kg);
  const prev7 = { value: avg(prev7Vals), count: prev7Vals.length };

  if (recent7.count > 0 && prev7.count > 0 && prev7.value > 0) {
    const changePct = ((recent7.value - prev7.value) / prev7.value) * 100;
    const rising = changePct > 0.5;
    const falling = changePct < -0.5;
    if (phase && (phase.phase_type === "cutting" || phase.phase_type === "comp_prep")) {
      if (rising) {
        out.push({
          id: "weight-vs-phase",
          tone: "warn",
          title: "El peso sube en fase de definición",
          detail: `Media 7d ${recent7.value.toFixed(1)} kg vs ${prev7.value.toFixed(1)} kg de la semana anterior (${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}%). Tu fase activa es "${phase.name}" (${phase.phase_type}).`,
        });
      } else {
        out.push({
          id: "weight-vs-phase",
          tone: "good",
          title: "El peso se alinea con la fase de definición",
          detail: `Media 7d ${recent7.value.toFixed(1)} kg vs ${prev7.value.toFixed(1)} kg de la semana anterior (${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}%).`,
        });
      }
    } else if (phase && phase.phase_type === "bulking") {
      if (falling) {
        out.push({
          id: "weight-vs-phase",
          tone: "warn",
          title: "El peso baja en fase de volumen",
          detail: `Media 7d ${recent7.value.toFixed(1)} kg vs ${prev7.value.toFixed(1)} kg de la semana anterior (${changePct.toFixed(1)}%). Tu fase activa es "${phase.name}" (bulking).`,
        });
      } else if (rising) {
        out.push({
          id: "weight-vs-phase",
          tone: "good",
          title: "El peso sube en fase de volumen",
          detail: `Media 7d ${recent7.value.toFixed(1)} kg vs ${prev7.value.toFixed(1)} kg de la semana anterior (+${changePct.toFixed(1)}%).`,
        });
      }
    } else if (recent7.count >= 3) {
      out.push({
        id: "weight-trend",
        tone: "info",
        title: "Tendencia de peso semanal",
        detail: `Media 7d ${recent7.value.toFixed(1)} kg vs ${prev7.value.toFixed(1)} kg de la semana anterior (${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}%). Sin fase activa que contrastar.`,
      });
    }
  }

  // --- 2) Distancia al peso objetivo de la fase ----------------------------
  if (phase?.target_weight_kg != null && input.weightSeries.length > 0) {
    const latest = input.weightSeries[input.weightSeries.length - 1].weight_kg;
    const diff = latest - phase.target_weight_kg;
    out.push({
      id: "weight-target",
      tone: Math.abs(diff) < 0.5 ? "good" : "info",
      title: "Distancia al peso objetivo de la fase",
      detail: `Último registro ${latest.toFixed(1)} kg; objetivo de "${phase.name}": ${phase.target_weight_kg} kg (${diff >= 0 ? "+" : ""}${diff.toFixed(1)} kg).`,
    });
  }

  // --- 3) Volumen de entrenamiento 7d vs 7d anteriores --------------------
  const setsRecent = input.sets.filter(
    (s) => !s.is_warmup && (s.reps ?? 0) > 0 && (s.weight_kg ?? 0) > 0,
  );
  const weekFrom = toTime(today) - 6 * DAY;
  const prevWeekFrom = toTime(today) - 13 * DAY;
  const prevWeekTo = toTime(today) - 7 * DAY;
  const recentSets = setsRecent.filter((s) => toTime(s.session_date) >= weekFrom).length;
  const prevSets = setsRecent.filter((s) => {
    const t = toTime(s.session_date);
    return t >= prevWeekFrom && t <= prevWeekTo;
  }).length;
  if (recentSets === 0 && prevSets > 0) {
    out.push({
      id: "volume-drop",
      tone: "warn",
      title: "Sin series efectivas esta semana",
      detail: `Semana anterior: ${prevSets} series efectivas; llevas 0 de los últimos 7 días.`,
    });
  } else if (prevSets > 0) {
    const change = ((recentSets - prevSets) / prevSets) * 100;
    if (change <= -40) {
      out.push({
        id: "volume-drop",
        tone: "warn",
        title: "Volumen de entrenamiento por debajo de la semana pasada",
        detail: `${recentSets} series efectivas en 7 días vs ${prevSets} de la semana anterior (${change.toFixed(0)}%).`,
      });
    } else if (change >= 40) {
      out.push({
        id: "volume-spike",
        tone: "info",
        title: "Subida brusca de volumen",
        detail: `${recentSets} series efectivas en 7 días vs ${prevSets} de la semana anterior (+${change.toFixed(0)}%). Vigila recuperación y sueño.`,
      });
    }
  }

  // --- 4) Estancamientos y PRs recientes (núcleo de análisis reutilizado) -
  const progress = analyzeExercises(input.sets);
  const stalled = progress.filter((p) => p.stall.stalled);
  if (stalled.length > 0) {
    out.push({
      id: "stalls",
      tone: stalled.length >= 3 ? "bad" : "warn",
      title: `Estancamiento en ${stalled.length} ejercicio${stalled.length === 1 ? "" : "s"}`,
      detail: `${stalled
        .slice(0, 3)
        .map((p) => p.name)
        .join(", ")}${stalled.length > 3 ? "…" : ""} — media de las últimas 4 sesiones sin mejora ≥1% (ver Análisis de entrenamiento).`,
    });
  }
  const prs30 = progress.filter((p) => {
    if (!p.bestE1rmDate) return false;
    return daysSince(p.bestE1rmDate, today) <= 30;
  });
  if (prs30.length > 0) {
    out.push({
      id: "prs",
      tone: "good",
      title: `${prs30.length} ejercicio${prs30.length === 1 ? "" : "s"} con e1RM récord en 30 días`,
      detail: prs30
        .slice(0, 4)
        .map((p) => `${p.name} (${Math.round(p.bestE1rm.oneRm * 10) / 10} kg)` )
        .join(" · ") + (prs30.length > 4 ? " · …" : ""),
    });
  }

  // --- 5) Proteína vs objetivo de la fase --------------------------------
  if (phase?.target_protein_g != null && phase.target_protein_g > 0) {
    const prot = windowAvg(
      input.nutrition.map((n) => ({ date: n.date, value: n.protein_g })),
      today,
      7,
    );
    if (prot.count > 0) {
      const ratio = (prot.value / phase.target_protein_g) * 100;
      out.push({
        id: "protein",
        tone: ratio >= 90 ? "good" : ratio >= 70 ? "warn" : "bad",
        title: "Proteína media 7d vs objetivo de la fase",
        detail: `Media ${prot.value.toFixed(0)} g/día (${prot.count} registro${prot.count === 1 ? "" : "s"}) vs objetivo ${phase.target_protein_g} g (${ratio.toFixed(0)}% del objetivo).`,
      });
    }
  }

  // --- 6) Sueño 7d vs media 30d -----------------------------------------
  const sleepHours = input.sleep
    .filter((s) => s.hours != null)
    .map((s) => ({ date: s.date, value: s.hours as number }));
  const sleep7 = windowAvg(sleepHours, today, 7);
  const sleep30 = windowAvg(sleepHours, today, 30);
  if (sleep7.count > 0 && sleep30.count >= 7 && sleep30.value > 0) {
    const change = ((sleep7.value - sleep30.value) / sleep30.value) * 100;
    if (change <= -15) {
      out.push({
        id: "sleep-drop",
        tone: "warn",
        title: "Sueño por debajo de tu media de 30 días",
        detail: `Media 7d ${sleep7.value.toFixed(1)} h vs ${sleep30.value.toFixed(1)} h de los últimos 30 días (${change.toFixed(0)}%).`,
      });
    }
  }

  // --- 7) Huecos de datos por módulo --------------------------------------
  const gaps: { id: string; label: string; lastDate: string | null }[] = [
    { id: "nutrition", label: "nutrición", lastDate: lastDateOf(input.nutrition.map((n) => n.date)) },
    { id: "training", label: "entrenamiento", lastDate: lastDateOf(input.sets.map((s) => s.session_date)) },
    { id: "weight", label: "peso", lastDate: lastDateOf(input.weightSeries.map((w) => w.date)) },
    { id: "sleep", label: "sueño", lastDate: lastDateOf(input.sleep.map((s) => s.date)) },
  ];
  for (const g of gaps) {
    if (g.lastDate == null) {
      out.push({
        id: `gap-${g.id}`,
        tone: "info",
        title: `Sin datos de ${g.label}`,
        detail: "Este módulo todavía no tiene registros; mientras no haya datos no se emite ninguna afirmación sobre él.",
      });
    } else {
      const d = daysSince(g.lastDate, today);
      if (d > 7) {
        out.push({
          id: `gap-${g.id}`,
          tone: "info",
          title: `Sin ${g.label} desde hace ${d} días`,
          detail: `Último registro: ${g.lastDate}. Los insights de este módulo quedan en pausa hasta que vuelvas a registrar.`,
        });
      }
    }
  }

  return out.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone] || a.title.localeCompare(b.title));
}

function lastDateOf(dates: string[]): string | null {
  let last: string | null = null;
  for (const d of dates) {
    if (d && (last == null || d > last)) last = d;
  }
  return last;
}