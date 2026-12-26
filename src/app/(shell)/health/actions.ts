"use server";

import { revalidatePath } from "next/cache";
import { labResultSchema, bloodPressureSchema } from "@/lib/validation/schemas";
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

function parseNumbers(formData: FormData, fields: string[]): Record<string, unknown> {
  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    if (v === "" || v === null) {
      raw[k] = null;
      return;
    }
    if (fields.includes(k)) {
      const n = Number(v);
      raw[k] = Number.isFinite(n) ? n : null;
    } else {
      raw[k] = v;
    }
  });
  return raw;
}

/** Registra un resultado de analítica. Datos médicos: privados por RLS. */
export async function addLabResult(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw = parseNumbers(formData, ["value", "ref_low", "ref_high"]);
  raw.tested_at = raw.tested_at || new Date().toISOString().slice(0, 10);

  const parsed = labResultSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  const { error } = await supabase
    .from("lab_results")
    .insert({ user_id: userId, ...parsed.data });
  if (error) return { error: error.message };

  revalidatePath("/health");
  return { ok: "Analítica registrada" };
}

/** Registra una toma de presión arterial (+ FC si se midió). */
export async function addBloodPressure(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw = parseNumbers(formData, ["systolic", "diastolic", "heart_rate"]);

  const parsed = bloodPressureSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  const { error } = await supabase
    .from("blood_pressure_logs")
    .insert({ user_id: userId, ...parsed.data });
  if (error) return { error: error.message };

  revalidatePath("/health");
  return { ok: "Presión arterial registrada" };
}