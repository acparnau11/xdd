/**
 * Núcleo puro de recordatorios (Fase 5 — OPTIMIZACIÓN).
 *
 * La tabla `reminders` de Supabase guarda `schedule` como jsonb con la forma
 * { times: string[] ("HH:MM"), days: number[] (0=Dom..6=Sáb), intervalDays: number|null }.
 *
 * Semántica de vencimiento (determinista y testeable):
 * - Si intervalDays > 1: vence cada N días contados desde la fecha ancla
 *   (created_at del recordatorio). Los días de la semana se ignoran en este modo.
 * - Si no: vence los días de la semana indicados (vacío = todos los días).
 *
 * No hay push ni cron en el cliente: la app calcula honestamente qué reminders
 * vencen HOY y los muestra. Las notificaciones del sistema requieren claves
 * VAPID del usuario (pendiente 🔒, ver ROADMAP).
 */

export const REMINDER_KINDS = [
  "weight",
  "meal",
  "training",
  "hydration",
  "measurement",
  "weekly_review",
  "monthly_report",
  "goal_alert",
  "anomaly",
] as const;

export type ReminderKind = (typeof REMINDER_KINDS)[number];

export const KIND_LABELS: Record<ReminderKind, string> = {
  weight: "Peso",
  meal: "Comida",
  training: "Entrenamiento",
  hydration: "Hidratación",
  measurement: "Perímetros",
  weekly_review: "Revisión semanal",
  monthly_report: "Informe mensual",
  goal_alert: "Objetivo",
  anomaly: "Anomalía",
};

/** 0 = domingo … 6 = sábado (convención de JS Date.getDay()). */
export const DAY_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;

export interface ReminderSchedule {
  /** Horarios "HH:MM" (ordering/validación; la vencimiento se calcula por día). */
  times: string[];
  /** Días de la semana 0-6; vacío = todos los días. */
  days: number[];
  /** Vence cada N días desde el ancla; null/1 = usa `days`. */
  intervalDays: number | null;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const EMPTY_SCHEDULE: ReminderSchedule = { times: [], days: [], intervalDays: null };

/** Parsing defensivo de un schedule jsonb arbitrario (BD legacy/corrupta no debe romper la UI). */
export function parseSchedule(raw: unknown): ReminderSchedule {
  if (typeof raw !== "object" || raw === null) return { ...EMPTY_SCHEDULE, days: [], times: [], intervalDays: null };
  const obj = raw as Record<string, unknown>;

  const times = Array.isArray(obj.times)
    ? Array.from(new Set(obj.times.filter((t): t is string => typeof t === "string" && TIME_RE.test(t))))
        .sort()
    : [];

  const days = Array.isArray(obj.days)
    ? Array.from(new Set(obj.days.filter((d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6)))
        .sort((a, b) => a - b)
    : [];

  let intervalDays: number | null = null;
  const iv = obj.intervalDays;
  if (typeof iv === "number" && Number.isInteger(iv) && iv > 1) intervalDays = iv;

  return { times, days, intervalDays };
}

/** Parsea una lista de horarios desde texto ("08:00, 13:30; 20:00") → válidos, únicos, ordenados. */
export function parseTimes(input: string): string[] {
  const parts = input.split(/[,;\n]/);
  const out: string[] = [];
  for (const p of parts) {
    const t = p.trim();
    if (!t) continue;
    if (TIME_RE.test(t)) out.push(t);
  }
  return Array.from(new Set(out)).sort();
}

/** Parsea días de la semana desde FormData/valores arbitrarios ("1", "1,3,5", [1,3]). */
export function parseDays(input: unknown): number[] {
  const values: unknown[] = Array.isArray(input) ? input : [input];
  const out: number[] = [];
  for (const v of values) {
    if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 6) {
      out.push(v);
      continue;
    }
    if (typeof v === "string") {
      for (const part of v.split(/[,;\s]/)) {
        const n = Number(part);
        if (part.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= 6) out.push(n);
      }
    }
  }
  return Array.from(new Set(out)).sort((a, b) => a - b);
}

function dayDiff(from: Date, to: Date): number {
  // Diferencia en días de calendario (independiente de la hora)
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const aMs = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  const bMs = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((bMs - aMs) / 86400000);
}

/** ¿Vence este recordatorio en la fecha dada? (ver semántica de intervalDays arriba) */
export function isDueOn(schedule: ReminderSchedule, date: Date, anchor: Date): boolean {
  if (Number.isNaN(date.getTime()) || Number.isNaN(anchor.getTime())) return false;

  const iv = schedule.intervalDays;
  if (iv !== null && iv > 1) {
    const diff = dayDiff(anchor, date);
    if (diff < 0) return false;
    return diff % iv === 0;
  }

  const days = schedule.days;
  if (days.length === 0) return true; // vacío = todos los días
  return days.includes(date.getDay());
}

/** Próxima fecha de vencimiento (YYYY-MM-DD local) desde `from`, o null si no hay ninguna en el horizonte. */
export function nextDueDate(
  schedule: ReminderSchedule,
  from: Date,
  anchor: Date,
  horizonDays = 400,
): string | null {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let i = 0; i <= horizonDays; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    if (isDueOn(schedule, d, anchor)) return toDateString(d);
  }
  return null;
}

export function toDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Descripción legible en español del schedule (para la UI). */
export function scheduleToText(schedule: ReminderSchedule): string {
  const s = parseSchedule(schedule);
  const parts: string[] = [];

  if (s.intervalDays !== null) {
    parts.push(`Cada ${s.intervalDays} días`);
  } else if (s.days.length === 0) {
    parts.push("Todos los días");
  } else if (s.days.length === 7) {
    parts.push("Todos los días");
  } else {
    // Orden canónico Dom..Sáb
    const ordered = [...s.days].sort((a, b) => a - b);
    parts.push(ordered.map((d) => DAY_LABELS[d]).join(", "));
  }

  if (s.times.length > 0) {
    parts.push(`a las ${s.times.join(", ")}`);
  }

  return parts.join(" · ");
}