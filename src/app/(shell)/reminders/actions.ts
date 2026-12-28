"use server";

import { revalidatePath } from "next/cache";
import { reminderCreateSchema } from "@/lib/validation/schemas";
import { getServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { parseSchedule, parseTimes, parseDays } from "@/lib/reminders/schedule";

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

/**
 * Crea un recordatorio. El schedule se normaliza con el mismo núcleo puro
 * que usa la UI (parseSchedule/parseTimes/parseDays) y se valida con Zod.
 */
export async function createReminder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const kind = String(formData.get("kind") ?? "");
  const times = parseTimes(String(formData.get("times") ?? ""));
  const days = parseDays(formData.getAll("days"));
  const intervalRaw = String(formData.get("interval_days") ?? "").trim();
  const intervalDays = intervalRaw === "" ? null : Number(intervalRaw);

  const parsed = reminderCreateSchema.safeParse({
    kind,
    schedule: { times, days, intervalDays: Number.isFinite(intervalDays) ? intervalDays : null },
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  // Normalización final defensiva (Zod ya valida; parseSchedule garantiza el invariante)
  const schedule = parseSchedule(parsed.data.schedule);

  const { error } = await supabase
    .from("reminders")
    .insert({ user_id: userId, kind: parsed.data.kind, schedule, enabled: true });
  if (error) return { error: `Error al guardar: ${error.message}` };

  revalidatePath("/reminders");
  return { ok: "Recordatorio creado" };
}

/** Activa/desactiva un recordatorio (toggle honesto: solo cambia `enabled`). */
export async function toggleReminder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const id = String(formData.get("id") ?? "");
  const enabled = formData.get("enabled") === "true";
  if (!id) return { error: "Falta el id" };

  const { error } = await supabase
    .from("reminders")
    .update({ enabled })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/reminders");
  return { ok: enabled ? "Recordatorio activado" : "Recordatorio pausado" };
}

/** Elimina un recordatorio (RLS owner_all + filtro user_id como doble defense). */
export async function deleteReminder(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Falta el id" };

  const { error } = await supabase.from("reminders").delete().eq("id", id).eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/reminders");
  return { ok: "Recordatorio eliminado" };
}