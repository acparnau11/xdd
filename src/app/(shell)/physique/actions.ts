"use server";

import { revalidatePath } from "next/cache";
import { weightLogSchema, measurementSchema } from "@/lib/validation/schemas";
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

/** Registra un punto de peso. Upsert por fecha: un peso por día. */
export async function logWeight(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    raw[k] = v === "" ? null : v;
  });
  raw.weight_kg = Number(raw.weight_kg);
  raw.logged_at = raw.logged_at || new Date().toISOString().slice(0, 10);

  const parsed = weightLogSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  const { error } = await supabase.from("weight_logs").upsert(
    { user_id: userId, ...parsed.data },
    { onConflict: "user_id,logged_at" },
  );
  if (error) return { error: error.message };

  revalidatePath("/physique");
  revalidatePath("/dashboard");
  return { ok: "Peso registrado" };
}

/** Registra un perímetro corporal. */
export async function logMeasurement(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    if (v === "") return;
    const n = Number(v);
    raw[k] = v !== "" && Number.isFinite(n) ? n : v;
  });
  raw.measured_at = raw.measured_at || new Date().toISOString().slice(0, 10);

  const parsed = measurementSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  const { error } = await supabase.from("measurements").insert({
    user_id: userId,
    ...parsed.data,
  });
  if (error) return { error: error.message };

  revalidatePath("/physique");
  return { ok: "Perímetros registrados" };
}