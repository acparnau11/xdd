"use server";

import { revalidatePath } from "next/cache";
import { profileSchema } from "@/lib/validation/schemas";
import { getServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export interface ActionState {
  error?: string;
  ok?: boolean;
}

/**
 * Actualiza el perfil deportivo del usuario autenticado.
 * Validación Zod en servidor: el cliente nunca es fuente de verdad.
 */
export async function updateProfile(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // FormData → objeto plano
  const raw: Record<string, unknown> = {};
  formData.forEach((value, key) => {
    raw[key] = value === "" ? null : value;
  });

  // Conversión de tipos numéricos
  const numFields = [
    "height_cm",
    "current_weight_kg",
    "target_weight_kg",
    "body_fat_pct",
    "training_years",
    "training_days_per_week",
  ];
  for (const f of numFields) {
    if (raw[f] !== null && raw[f] !== undefined) {
      const n = Number(raw[f]);
      raw[f] = Number.isFinite(n) ? n : null;
    }
  }

  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  const { error } = await supabase
    .from("profiles")
    .upsert({ user_id: user.id, ...parsed.data, updated_at: new Date().toISOString() });

  if (error) return { error: `Error al guardar: ${error.message}` };

  revalidatePath("/dashboard");
  revalidatePath("/settings");
  return { ok: true };
}