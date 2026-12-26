"use server";

import { revalidatePath } from "next/cache";
import { sleepLogSchema, recoveryLogSchema } from "@/lib/validation/schemas";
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

function parseFormData(formData: FormData): Record<string, unknown> {
  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    if (v === "" || v === null) {
      raw[k] = null;
      return;
    }
    const n = Number(v);
    raw[k] = Number.isFinite(n) && typeof v === "string" && v.trim() !== "" ? n : v;
  });
  return raw;
}

/** Registra sueño del día (un registro por fecha). */
export async function logSleep(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw = parseFormData(formData);
  raw.sleep_date = raw.sleep_date || new Date().toISOString().slice(0, 10);
  const parsed = sleepLogSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };

  // Convención 1 registro/día: borrar el anterior e insertar (robusto sin
  // constraint única; la 0003 la añade a nivel de esquema).
  const { error: delError } = await supabase
    .from("sleep_logs")
    .delete()
    .eq("user_id", userId)
    .eq("sleep_date", parsed.data.sleep_date);
  if (delError) return { error: delError.message };

  const { error } = await supabase.from("sleep_logs").insert({ user_id: userId, ...parsed.data });
  if (error) return { error: error.message };

  revalidatePath("/recovery");
  revalidatePath("/dashboard");
  return { ok: "Sueño registrado" };
}

/** Registra métricas de recuperación del día. */
export async function logRecovery(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw = parseFormData(formData);
  raw.recovery_date = raw.recovery_date || new Date().toISOString().slice(0, 10);
  const parsed = recoveryLogSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };

  // Upsert implícito: si ya existe registro del día, el schema permite múltiples,
  // pero la convención de la app es 1 registro/día → borramos el anterior.
  const { error: delError } = await supabase
    .from("recovery_logs")
    .delete()
    .eq("user_id", userId)
    .eq("recovery_date", parsed.data.recovery_date);
  if (delError) return { error: delError.message };

  const { error } = await supabase
    .from("recovery_logs")
    .insert({ user_id: userId, ...parsed.data });
  if (error) return { error: error.message };

  revalidatePath("/recovery");
  revalidatePath("/dashboard");
  return { ok: "Recuperación registrada" };
}