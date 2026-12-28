/**
 * Contexto deportivo estructurado por consulta — función pura y determinista.
 *
 * Convierte los datos reales de la app (perfil, fase activa, peso, nutrición,
 * series, sueño, recuperación e insights del motor de inteligencia) en un
 * bloque de texto compacto y ordenado que se entrega al modelo como única
 * fuente de hechos. Regla de oro: si un dato no existe, se dice "sin dato";
 * nunca se rellena con valores inventados.
 */
import type { Insight, PhaseSnapshot } from "@/lib/intelligence/insights";
import type { AnalysisSetRow } from "@/lib/training/analysis";
import { calculateRecoveryScore, DEFAULT_RECOVERY_WEIGHTS } from "@/lib/calculations/recovery";

export interface SportContextProfile {
  sex: string | null;
  birth_date: string | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  target_weight_kg: number | null;
  body_fat_pct: number | null;
  training_years: number | null;
  training_days_per_week: number | null;
  activity_level: string | null;
}

export interface SportContextInput {
  /** Fecha de hoy (YYYY-MM-DD) — inyectada para testabilidad. */
  today: string;
  profile: SportContextProfile | null;
  phase: PhaseSnapshot | null;
  /** Registros de peso (cualquier periodo, ascendente); se resume aquí. */
  weights: { date: string; weight_kg: number }[];
  /** Ingestas de los últimos ~30 días. */
  nutrition: { date: string; kcal: number; protein_g: number }[];
  /** Series de los últimos ~60 días (filas de análisis). */
  sets: AnalysisSetRow[];
  /** Sueño de los últimos ~30 días (null = sin dato de horas). */
  sleep: { date: string; hours: number | null }[];
  /** Recuperación de los últimos ~14 días. */
  recovery: {
    date: string;
    hrv_ms: number | null;
    fatigue: number | null;
    soreness: number | null;
    stress: number | null;
  }[];
  /** Insights del motor de inteligencia (ordenados por severidad). */
  insights: Insight[];
}

const DAY = 86400000;

function toTime(date: string): number {
  return new Date(`${date}T00:00:00Z`).getTime();
}

function withinDays(date: string, today: string, days: number): boolean {
  return toTime(date) >= toTime(today) - (days - 1) * DAY && toTime(date) <= toTime(today);
}

function avg(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function fmt(n: number, decimals = 1): string {
  return n.toFixed(decimals);
}

function orSinDato(value: string | null): string {
  return value ?? "sin dato";
}

function ageFromBirth(birthDate: string, today: string): number | null {
  const birth = toTime(birthDate);
  if (Number.isNaN(birth)) return null;
  const years = (toTime(today) - birth) / (365.25 * DAY);
  return years >= 0 ? Math.floor(years) : null;
}

/**
 * Construye el bloque de contexto. Determinista: mismas entradas → mismo texto.
 * Secciones en orden fijo; cada una declara honestamente si no tiene datos.
 */
export function buildSportContext(input: SportContextInput): string {
  const { today } = input;
  const sections: string[] = [];

  // --- Perfil ---
  if (input.profile) {
    const p = input.profile;
    const age = p.birth_date ? ageFromBirth(p.birth_date, today) : null;
    sections.push(
      [
        "PERFIL:",
        `- Sexo: ${orSinDato(p.sex)}; edad: ${age != null ? `${age} años` : "sin dato"}.`,
        `- Altura: ${p.height_cm != null ? `${fmt(p.height_cm, 0)} cm` : "sin dato"}; peso actual: ${p.current_weight_kg != null ? `${fmt(p.current_weight_kg)} kg` : "sin dato"}; peso objetivo: ${p.target_weight_kg != null ? `${fmt(p.target_weight_kg)} kg` : "sin dato"}.`,
        `- Grasa corporal: ${p.body_fat_pct != null ? `${fmt(p.body_fat_pct)}%` : "sin dato"}; años entrenando: ${p.training_years != null ? fmt(p.training_years, 0) : "sin dato"}; días de entreno/semana: ${p.training_days_per_week != null ? fmt(p.training_days_per_week, 0) : "sin dato"}; nivel de actividad: ${orSinDato(p.activity_level)}.`,
      ].join("\n"),
    );
  } else {
    sections.push("PERFIL:\n- Sin dato (el usuario no ha completado su perfil).");
  }

  // --- Fase activa del planificador ---
  if (input.phase) {
    const ph = input.phase;
    sections.push(
      [
        "FASE ACTIVA DEL PLANIFICADOR:",
        `- ${ph.name} (tipo: ${ph.phase_type}); periodo: ${ph.start_date} → ${ph.end_date ?? "sin fin"}.`,
        `- Objetivos de fase: peso ${ph.target_weight_kg != null ? `${fmt(ph.target_weight_kg)} kg` : "sin dato"}; kcal ${ph.target_kcal != null ? fmt(ph.target_kcal, 0) : "sin dato"}; proteína ${ph.target_protein_g != null ? `${fmt(ph.target_protein_g, 0)} g` : "sin dato"}.`,
      ].join("\n"),
    );
  } else {
    sections.push("FASE ACTIVA DEL PLANIFICADOR:\n- Sin fase activa en la fecha de hoy.");
  }

  // --- Peso (ventana de 90 días) ---
  const weights90 = input.weights.filter((w) => withinDays(w.date, today, 90));
  if (weights90.length === 0) {
    sections.push("PESO (últimos 90 días):\n- Sin registros.");
  } else {
    const first = weights90[0];
    const last = weights90[weights90.length - 1];
    const change = last.weight_kg - first.weight_kg;
    const days = Math.max(1, Math.round((toTime(last.date) - toTime(first.date)) / DAY));
    const mean = avg(weights90.map((w) => w.weight_kg))!;
    const weekly = weights90.length >= 2 ? (change / days) * 7 : null;
    const last7 = weights90.filter((w) => withinDays(w.date, today, 7));
    const last7Mean = avg(last7.map((w) => w.weight_kg));
    sections.push(
      [
        "PESO (últimos 90 días):",
        `- ${weights90.length} registros; último: ${fmt(last.weight_kg)} kg el ${last.date}; media: ${fmt(mean)} kg.`,
        `- Cambio primer→último registro: ${change >= 0 ? "+" : ""}${fmt(change, 2)} kg en ${days} días${weights90.length >= 2 && weekly != null ? ` (ritmo ${weekly >= 0 ? "+" : ""}${fmt(weekly, 2)}/kg por semana, tendencia lineal entre extremos)` : ""}.`,
        last7Mean != null ? `- Media últimos 7 días: ${fmt(last7Mean)} kg (${last7.length} registros).` : "- Media últimos 7 días: sin registros en la ventana.",
      ].join("\n"),
    );
  }

  // --- Nutrición (ventana de 30 días) ---
  const nut30 = input.nutrition.filter((n) => withinDays(n.date, today, 30));
  if (nut30.length === 0) {
    sections.push("NUTRICIÓN (últimos 30 días):\n- Sin registros.");
  } else {
    const nDays = new Set(nut30.map((n) => n.date)).size;
    const kcalMean = avg(nut30.map((n) => n.kcal))!;
    const protMean = avg(nut30.map((n) => n.protein_g))!;
    sections.push(
      [
        "NUTRICIÓN (últimos 30 días):",
        `- ${nDays} días con registro; media de ingesta: ${fmt(kcalMean, 0)} kcal · ${fmt(protMean, 0)} g proteína/día.`,
      ].join("\n"),
    );
  }

  // --- Entrenamiento (ventana de 28 días) ---
  const recentSets = input.sets.filter((s) => withinDays(s.session_date, today, 28));
  if (recentSets.length === 0) {
    sections.push("ENTRENAMIENTO (últimos 28 días):\n- Sin series registradas.");
  } else {
    const sessions = new Map<string, { tonnage: number; sets: number; muscles: Set<string>; date: string }>();
    for (const s of recentSets) {
      const entry = sessions.get(s.session_id) ?? { tonnage: 0, sets: 0, muscles: new Set<string>(), date: s.session_date };
      if (!s.is_warmup) {
        entry.tonnage += (s.reps ?? 0) * (s.weight_kg ?? 0);
        entry.sets += 1;
        if (s.primary_muscle) entry.muscles.add(s.primary_muscle);
      }
      sessions.set(s.session_id, entry);
    }
    let tonnage = 0;
    let effectiveSets = 0;
    const muscleCounts = new Map<string, number>();
    let lastDate = "";
    for (const entry of sessions.values()) {
      tonnage += entry.tonnage;
      effectiveSets += entry.sets;
      for (const m of entry.muscles) muscleCounts.set(m, (muscleCounts.get(m) ?? 0) + 1);
      if (entry.date > lastDate) lastDate = entry.date;
    }
    const topMuscles = [...muscleCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5)
      .map(([m, n]) => `${m} (${n} sesiones)`);
    sections.push(
      [
        "ENTRENAMIENTO (últimos 28 días):",
        `- ${sessions.size} sesiones con series; ${effectiveSets} series efectivas; tonelaje total: ${fmt(tonnage, 0)} kg.`,
        `- Grupos musculares más frecuentes: ${topMuscles.length > 0 ? topMuscles.join(", ") : "sin dato"}; última sesión registrada: ${lastDate || "sin dato"}.`,
      ].join("\n"),
    );
  }

  // --- Sueño y recuperación ---
  const rec14 = input.recovery.filter((r) => withinDays(r.date, today, 14));
  const sleep30 = input.sleep.filter((s) => withinDays(s.date, today, 30) && s.hours != null);
  if (rec14.length === 0 && sleep30.length === 0) {
    sections.push("SUEÑO Y RECUPERACIÓN (últimos 30/14 días):\n- Sin registros.");
  } else {
    const lines: string[] = ["SUEÑO Y RECUPERACIÓN:"];
    if (sleep30.length > 0) {
      lines.push(`- Sueño (últimos 30 días): media ${fmt(avg(sleep30.map((s) => s.hours!))!)} h (${sleep30.length} noches).`);
    } else {
      lines.push("- Sueño: sin registros.");
    }
    if (rec14.length > 0) {
      const scores = rec14.map((r) =>
        calculateRecoveryScore(
          {
            hrvMs: r.hrv_ms ?? undefined,
            fatigue: r.fatigue ?? undefined,
            soreness: r.soreness ?? undefined,
            stress: r.stress ?? undefined,
          },
          DEFAULT_RECOVERY_WEIGHTS,
        ).score,
      );
      const hrv = avg(rec14.map((r) => r.hrv_ms).filter((v): v is number => v != null));
      const fatigue = avg(rec14.map((r) => r.fatigue).filter((v): v is number => v != null));
      lines.push(
        `- Recuperación (últimos 14 días): score medio ${fmt(avg(scores) ?? 0, 0)}; ${hrv != null ? `HRV media ${fmt(hrv, 0)} ms` : "sin HRV"}; ${fatigue != null ? `fatiga media ${fmt(fatigue)}` : "sin fatiga"}.`,
      );
    } else {
      lines.push("- Recuperación: sin registros.");
    }
    sections.push(lines.join("\n"));
  }

  // --- Insights del motor de inteligencia ---
  if (input.insights.length === 0) {
    sections.push("INSIGHTS (motor de inteligencia): ninguno (datos insuficientes o todo en orden).");
  } else {
    const lines = input.insights.slice(0, 8).map((i) => `- [${i.tone}] ${i.title}: ${i.detail}`);
    sections.push(`INSIGHTS (motor de inteligencia, ${Math.min(input.insights.length, 8)} de ${input.insights.length}):\n${lines.join("\n")}`);
  }

  return sections.join("\n\n");
}