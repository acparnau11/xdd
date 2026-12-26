"use server";

import { revalidatePath } from "next/cache";
import { nutritionLogSchema, foodSchema, stepsLogSchema } from "@/lib/validation/schemas";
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

/**
 * Registra una ingesta. Los macros se resuelven SIEMPRE en servidor a partir
 * de foods.per_100g — el cliente nunca aporta valores nutricionales calculados.
 * Distingue peso crudo/cocinado/desecado mediante grams_state del alimento.
 */
export async function logNutritionEntry(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    raw[k] = v === "" ? null : v;
  });
  raw.grams = Number(raw.grams);
  raw.logged_at = raw.logged_at || new Date().toISOString().slice(0, 10);

  const parsed = nutritionLogSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }
  const entry = parsed.data;

  // Resolver el alimento y sus macros por 100 g
  interface ResolvedFood {
    per_100g: Record<string, number>;
    state_at_100g: string | null;
  }
  let food: ResolvedFood | null = null;
  if (entry.food_id) {
    const { data } = await supabase
      .from("foods")
      .select("per_100g, state_at_100g, user_id")
      .eq("id", entry.food_id)
      .maybeSingle();
    if (!data) return { error: "Alimento no encontrado" };
    // RLS ya garantiza que solo se ve el propio o el global; doble chequeo:
    if (data.user_id !== null && data.user_id !== userId) {
      return { error: "Alimento no autorizado" };
    }
    food = {
      per_100g: data.per_100g as Record<string, number>,
      state_at_100g: (data.state_at_100g as string) ?? null,
    };
  } else if (entry.recipe_id) {
    const { data } = await supabase
      .from("recipes")
      .select("totals_per_100g, user_id")
      .eq("id", entry.recipe_id)
      .maybeSingle();
    if (!data) return { error: "Receta no encontrada" };
    if (!data.totals_per_100g) {
      return { error: "La receta aún no tiene totales calculados" };
    }
    food = { per_100g: data.totals_per_100g as Record<string, number>, state_at_100g: null };
  } else {
    return { error: "Debes indicar un alimento o una receta" };
  }
  if (!food) return { error: "Alimento no resuelto" };

  const per100 = food.per_100g;
  const factor = entry.grams / 100;

  // Advertencia de estado crudo/cocinado: si el usuario registra grams_state
  // distinto del del alimento, lo dejamos pasar pero lo registramos en la nota
  // (la tabla conserva grams_state del registro para trazabilidad).
  const { error } = await supabase.from("nutrition_logs").insert({
    user_id: userId,
    logged_at: entry.logged_at,
    meal: entry.meal,
    food_id: entry.food_id ?? null,
    recipe_id: entry.recipe_id ?? null,
    grams: entry.grams,
    grams_state: entry.grams_state ?? food.state_at_100g ?? "raw",
    kcal: Math.round((per100.kcal ?? 0) * factor * 10) / 10,
    protein_g: Math.round((per100.protein_g ?? 0) * factor * 10) / 10,
    carbs_g: Math.round((per100.carbs_g ?? 0) * factor * 10) / 10,
    fat_g: Math.round((per100.fat_g ?? 0) * factor * 10) / 10,
    fiber_g: per100.fiber_g !== undefined ? Math.round((per100.fiber_g ?? 0) * factor * 10) / 10 : null,
    sodium_mg: per100.sodium_mg !== undefined ? Math.round((per100.sodium_mg ?? 0) * factor * 10) / 10 : null,
    potassium_mg:
      per100.potassium_mg !== undefined
        ? Math.round((per100.potassium_mg ?? 0) * factor * 10) / 10
        : null,
    note: entry.note ?? null,
  });
  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { ok: "Ingesta registrada" };
}

/** Crea un alimento personalizado (user_id = usuario actual). */
export async function createFood(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    raw[k] = v === "" ? null : v;
  });
  for (const f of ["kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "sodium_mg", "potassium_mg"]) {
    if (raw[`per_100g_${f}`] !== undefined) {
      raw.per_100g = raw.per_100g ?? {};
      (raw.per_100g as Record<string, unknown>)[f] = Number(raw[`per_100g_${f}`]) || 0;
      delete raw[`per_100g_${f}`];
    }
  }

  const parsed = foodSchema.safeParse({
    name: raw.name,
    brand: raw.brand ?? undefined,
    per_100g: raw.per_100g,
    state_at_100g: raw.state_at_100g ?? undefined,
    category: raw.category ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  const { error } = await supabase
    .from("foods")
    .insert({ user_id: userId, ...parsed.data });
  if (error) {
    if (error.code === "23505") return { error: "Ya existe un alimento con ese nombre y marca" };
    return { error: error.message };
  }

  revalidatePath("/nutrition");
  return { ok: "Alimento creado" };
}

/** Registra pasos del día (upsert: un valor por fecha). */
export async function logSteps(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const raw: Record<string, unknown> = {};
  formData.forEach((v, k) => {
    raw[k] = v === "" ? null : v;
  });
  raw.steps = Number(raw.steps);
  raw.step_date = raw.step_date || new Date().toISOString().slice(0, 10);

  const parsed = stepsLogSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };

  const { error } = await supabase
    .from("steps_logs")
    .upsert({ user_id: userId, ...parsed.data }, { onConflict: "user_id,step_date" });
  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { ok: "Pasos registrados" };
}

/** Suma agua del día (upsert acumulativo). */
export async function addWater(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const amount = Number(formData.get("ml") ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Cantidad no válida" };

  const today = new Date().toISOString().slice(0, 10);
  const { data: existing } = await supabase
    .from("water_logs")
    .select("ml")
    .eq("user_id", userId)
    .eq("water_date", today)
    .maybeSingle();

  const { error } = await supabase.from("water_logs").upsert(
    {
      user_id: userId,
      water_date: today,
      ml: (existing?.ml ?? 0) + amount,
    },
    { onConflict: "user_id,water_date" },
  );
  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  return { ok: `${amount} ml añadidos` };
}