"use server";

import { revalidatePath } from "next/cache";
import { cardioLogSchema } from "@/lib/validation/schemas";
import { getServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export interface ActionState {
  error?: string;
  ok?: string;
}

async function requireUserId(): Promise<string> {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return user.id;
}

/** Registra una sesión de cardio. Las kcal quedan marcadas como estimadas. */
export async function logCardio(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    if (v === "" || v === null) {
      raw[k] = null;
      return;
    }
    const n = Number(v);
    raw[k] = Number.isFinite(n) ? n : v;
  });
  raw.cardio_date = raw.cardio_date || new Date().toISOString().slice(0, 10);
  // Las kcal de máquinas/dispositivos SIEMPRE se marcan como estimadas
  raw.is_estimate = true;

  const parsed = cardioLogSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  const { error } = await supabase.from("cardio_logs").insert({
    user_id: userId,
    ...parsed.data,
    is_estimate: true,
  });
  if (error) return { error: error.message };

  revalidatePath("/cardio");
  revalidatePath("/dashboard");
  return { ok: "Cardio registrado" };
}