/**
 * Configuración de IA — SOLO SERVIDOR.
 *
 * El proveedor y el modelo se controlan por variables de entorno:
 *  - AI_PROVIDER        (por defecto "anthropic"; único proveedor implementado)
 *  - AI_MODEL           (ID exacto del modelo, p. ej. claude-sonnet-5-6)
 *  - ANTHROPIC_API_KEY  (clave de la API de Claude)
 *
 * Reglas del proyecto:
 *  - NUNCA importar este módulo desde componentes de cliente (lee secretos).
 *  - La app nunca simula IA: si no está configurada, la UI lo dice honestamente.
 *  - El valor de la clave jamás se escribe en logs ni en la UI; solo su presencia.
 */

export const SUPPORTED_PROVIDERS = ["anthropic"] as const;
export type AiProviderName = (typeof SUPPORTED_PROVIDERS)[number];

const rawProvider = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();

/** Proveedor efectivo (por defecto anthropic si la variable está vacía). */
export const aiProvider: AiProviderName | string = rawProvider === "" ? "anthropic" : rawProvider;

export const aiModel = (process.env.AI_MODEL ?? "").trim();
export const anthropicApiKey = (process.env.ANTHROPIC_API_KEY ?? "").trim();

export function isAiProviderSupported(): boolean {
  return (SUPPORTED_PROVIDERS as readonly string[]).includes(aiProvider);
}

/** True solo si hay proveedor soportado + modelo + clave. Sin simulaciones. */
export function isAiConfigured(): boolean {
  return isAiProviderSupported() && aiModel.length > 0 && anthropicApiKey.length > 0;
}

/** Nombres (no valores) de las variables de entorno de IA que faltan. */
export function missingAiEnvVars(): string[] {
  const missing: string[] = [];
  if (!isAiProviderSupported()) missing.push("AI_PROVIDER");
  if (aiModel.length === 0) missing.push("AI_MODEL");
  if (anthropicApiKey.length === 0) missing.push("ANTHROPIC_API_KEY");
  return missing;
}