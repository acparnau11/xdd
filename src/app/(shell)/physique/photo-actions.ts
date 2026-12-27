"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerClient } from "@/lib/supabase/server";

const CATEGORIES = [
  "front",
  "back",
  "left_profile",
  "right_profile",
  "pose",
  "free",
  "other",
] as const;

export interface PhotoRow {
  id: string;
  taken_at: string;
  category: string;
  storage_path: string;
  note: string | null;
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
 * Registra los metadatos de una foto ya subida al bucket privado 'photos'
 * (la subida la hace el cliente con la sesión del usuario; la policy de
 * storage exige que la ruta empiece por {user_id}/).
 */
export async function savePhotoRow(
  _prev: { error?: string; ok?: string },
  formData: FormData,
): Promise<{ error?: string; ok?: string }> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const storagePath = String(formData.get("storage_path") ?? "");
  const takenAt =
    String(formData.get("taken_at") ?? "") || new Date().toISOString().slice(0, 10);
  const category = String(formData.get("category") ?? "free");
  const note = String(formData.get("note") ?? "") || null;

  // Doble chequeo de la ruta (la policy de storage ya la exige; aquí se
  // valida además antes de insertar el registro).
  if (!storagePath || !storagePath.startsWith(`${userId}/`)) {
    return { error: "Ruta de archivo no válida" };
  }
  if (!CATEGORIES.includes(category as (typeof CATEGORIES)[number])) {
    return { error: "Categoría no válida" };
  }

  const { error } = await supabase.from("photos").insert({
    user_id: userId,
    taken_at: takenAt,
    category,
    storage_path: storagePath,
    note,
  });
  if (error) return { error: error.message };

  revalidatePath("/physique");
  return { ok: "Foto guardada" };
}

/** Elimina una foto: archivo del storage + registro. Reporta honestamente si solo una parte tiene éxito. */
export async function deletePhotoRow(
  _prev: { error?: string; ok?: string },
  formData: FormData,
): Promise<{ error?: string; ok?: string }> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Falta el identificador" };

  const { data: row } = await supabase
    .from("photos")
    .select("storage_path")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!row) return { error: "Foto no encontrada" };

  const { error: removeError } = await supabase.storage
    .from("photos")
    .remove([row.storage_path as string]);
  const { error } = await supabase
    .from("photos")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };

  revalidatePath("/physique");
  if (removeError) {
    return { ok: "Registro eliminado, pero el archivo no se pudo borrar del storage" };
  }
  return { ok: "Foto eliminada" };
}