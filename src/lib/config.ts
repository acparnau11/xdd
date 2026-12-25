/**
 * Configuración central. Determina si la app puede funcionar (Supabase configurado)
 * sin lanzar errores crípticos: si falta, la UI muestra la pantalla de configuración.
 */

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured =
  supabaseUrl.startsWith("https://") && supabaseAnonKey.length > 20;

export function missingEnvVars(): string[] {
  const missing: string[] = [];
  if (!isSupabaseConfigured) {
    if (!supabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL");
    if (!supabaseAnonKey) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  return missing;
}