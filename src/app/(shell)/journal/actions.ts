"use server";

import { revalidatePath } from "next/cache";
import { getServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export interface ActionState {
  error?: string;
  ok?: string;
}

/**
 * Guarda la entrada del diario de un día (upsert: unique user_id+entry_date).
 * El estado físico y el ánimo son subjetivos y se etiquetan como tales.
 */
export async function saveJournalEntry(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const entryDate = (formData.get("entry_date") as string) || new Date().toISOString().slice(0, 10);
  const physicalState = (formData.get("physical_state") as string)?.trim() || null;
  const moodRaw = formData.get("mood");
  const mood = moodRaw ? Number(moodRaw) : null;
  const content = (formData.get("content") as string)?.trim() || null;

  if (mood !== null && (!Number.isInteger(mood) || mood < 1 || mood > 5)) {
    return { error: "El ánimo debe ser 1-5" };
  }

  const { error } = await supabase.from("journal_entries").upsert(
    {
      user_id: user.id,
      entry_date: entryDate,
      physical_state: physicalState,
      mood,
      content,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,entry_date" },
  );
  if (error) return { error: error.message };

  revalidatePath("/journal");
  return { ok: "Entrada guardada" };
}