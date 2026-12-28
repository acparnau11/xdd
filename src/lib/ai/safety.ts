/**
 * Reglas de seguridad de la IA y construcción de prompts — funciones puras.
 *
 * Filosofía del proyecto (idéntica al resto de la app):
 *  - Grounding total: el modelo solo conoce los datos reales que la app le
 *    proporciona; nunca inventa cifras, historiales ni registros.
 *  - Hechos ≠ hipótesis: la revisión semanal mantiene los hechos medidos
 *    deterministas y la IA solo aporta hipótesis/recomendaciones/huecos.
 *  - Frontera médica: no diagnostica ni trata; ante dolor, lesión o problema
 *    clínico deriva a profesional cualificado.
 *  - Sin dopaje ni protocolos extremos: rechaza y explica.
 */

/** Propósitos de IA usados en chat (coinciden con el CHECK de ai_interactions). */
export const COACH_PURPOSES = ["coach", "diet", "training"] as const;
export type CoachPurpose = (typeof COACH_PURPOSES)[number];

/** Propósitos completos (chat + revisión semanal). */
export type AiPurpose = CoachPurpose | "weekly_review";

export const PURPOSE_LABELS: Record<AiPurpose, string> = {
  coach: "Coach general",
  diet: "Asistente de nutrición",
  training: "Asistente de entrenamiento",
  weekly_review: "Revisión semanal",
};

const ROLE_LINE: Record<AiPurpose, string> = {
  coach: "Eres el asistente de entrenamiento de una app personal de fuerza y fitness. Tu función es orientar de forma general sobre entrenamiento, adherencia y recuperación, citando siempre los datos reales del usuario.",
  diet: "Eres el asistente de nutrición de una app personal de fuerza y fitness. Orientas de forma educativa y general sobre ingesta y adherencia respecto a los objetivos de la fase activa. No eres dietista-nutricionista clínico ni tratas ningún problema médico.",
  training: "Eres el asistente de programación de entrenamiento de una app personal de fuerza y fitness. Ayudas con ejercicios, series, repeticiones y progresión basándote EXCLUSIVAMENTE en el histórico real de sesiones que se te proporciona.",
  weekly_review: "Eres el motor de análisis semanal de una app personal de fuerza y fitness. Recibes agregados deterministas ya verificados y tu única función es proponer hipótesis, aspectos a revisar y huecos de datos.",
};

const FOCUS_LINE: Record<AiPurpose, string> = {
  coach: "Responde como coach de fuerza y fitness: contexto general, adherencia, progresión y recuperación. Cuando des una recomendación, cita el dato real en que la basas.",
  diet: "Céntrate en ingesta energética y proteína respecto a los objetivos de la fase activa. Da educación nutricional general; nunca diagnósticos ni planes clínicos para trastornos alimentarios.",
  training: "Céntrate en la programación: volumen, progresión de cargas y grupos musculares, siempre anclado al histórico real de series registrado.",
  weekly_review: "Produce EXACTAMENTE el formato estructurado solicitado: hipótesis como hipótesis (posibles causas, nunca afirmadas como hecho), recomendaciones accionables y huecos de datos. No inventes hechos medidos: los hechos ya vienen del agregado determinista.",
};

/** Reglas comunes a todos los propósitos (seguridad + honestidad). */
const SAFETY_RULES = `REGLAS INQUEBRANTABLES:
1. Usa ÚNICAMENTE los datos reales que se te proporcionan en el contexto. Nunca inventes cifras, registros, historiales ni fechas. Si un dato no está en el contexto, di que no lo tienes.
2. Distingue siempre entre hecho medido e hipótesis. Una hipótesis se presenta como posible causa, nunca como hecho.
3. No eres médico. No des diagnósticos ni tratamientos. Ante dolor, lesión, síntomas o trastornos clínicos (incluido el de la alimentación), recomienda acudir a un profesional cualificado (médico, fisioterapeuta, dietista-nutricionista).
4. Nunca recomiendes dopaje, sustancias ilegales ni prácticas peligrosas. No propongas déficits calóricos extremos ni protocolos de riesgo; si el usuario los pide, recházalo y explica por qué.
5. Responde en español, de forma concisa y directa, sin relleno.
6. Si una petición es dañina o queda fuera del ámbito deportivo, recházala honestamente y explica el motivo.`;

/**
 * Prompt de sistema completo: rol + reglas de seguridad + foco del propósito
 * + contexto estructurado de datos reales (al final, lo más volátil).
 */
export function buildSystemPrompt(purpose: AiPurpose, context: string): string {
  return [
    ROLE_LINE[purpose],
    SAFETY_RULES,
    FOCUS_LINE[purpose],
    "--- DATOS REALES DE LA APP (única fuente de hechos) ---",
    context,
    "--- FIN DE LOS DATOS ---",
  ].join("\n\n");
}

/**
 * Mensaje de usuario para la revisión semanal: entrega el informe
 * determinista ya agregado y exige la salida estructurada.
 */
export function buildWeeklyReviewUserMessage(content: Record<string, unknown>): string {
  return [
    "Este es el agregado determinista de los últimos 7 días (hechos medidos y tendencias ya calculados por la app, sin IA):",
    "",
    JSON.stringify(content, null, 2),
    "",
    "Genera la revisión semanal: hypotheses (posibles causas, como hipótesis), recommendations (accionables) y data_gaps (dónde faltan datos). No contradigas los hechos medidos.",
  ].join("\n");
}