"use server";

import { revalidatePath } from "next/cache";
import { phaseSchema } from "@/lib/validation/schemas";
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

/** Crea o actualiza una fase del planificador anual. */
export async function upsertPhase(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    if (v === "" || v === null) {
      raw[k] = null;
      return;
    }
    const n = Number(v);
    raw[k] = Number.isFinite(n) && typeof v === "string" ? n : v;
  });

  const id = raw.id as string | null;
  const payload = { ...raw };
  delete payload.id;

  const parsed = phaseSchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  if (parsed.data.end_date && parsed.data.end_date < parsed.data.start_date) {
    return { error: "La fecha fin no puede ser anterior a la de inicio" };
  }

  if (id) {
    const { error } = await supabase
      .from("phases")
      .update(parsed.data)
      .eq("id", id)
      .eq("user_id", userId);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase
      .from("phases")
      .insert({ user_id: userId, ...parsed.data });
    if (error) return { error: error.message };
  }

  revalidatePath("/planner");
  revalidatePath("/dashboard");
  return { ok: "Fase guardada" };
}

/** Elimina una fase (con confirmación implícita en la UI). */
export async function deletePhase(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const id = formData.get("id") as string;
  if (!id) return { error: "Falta la fase" };

  const { error } = await supabase
    .from("phases")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/planner");
  return { ok: "Fase eliminada" };
}