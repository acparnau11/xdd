"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getServerClient } from "@/lib/supabase/server";
import {
  recipeSchema,
  mealTemplateItemSchema,
  mealTemplateSchema,
} from "@/lib/validation/schemas";
import {
  computeRecipeTotals,
  scaleMacros,
  sumMacros,
  type MacroBundle,
} from "@/lib/nutrition/recipes";
import type { ActionState } from "./actions";

export type { ActionState };

async function requireUserId(): Promise<string> {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return user.id;
}

// ---------------------------------------------------------------------------
// Recetas
// ---------------------------------------------------------------------------

/**
 * Crea o actualiza una receta. Los macros se resuelven SIEMPRE en servidor a
 * partir de foods.per_100g (RLS: propios o globales); el total por 100 g se
 * cachea en recipes.totals_per_100g.
 */
export async function saveRecipe(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const foodIds = formData.getAll("ingredient_food_id").map(String);
  const gramsList = formData.getAll("ingredient_grams").map((v) => Number(v));
  const ingredients = foodIds
    .map((id, i) => ({ food_id: id, grams: gramsList[i] }))
    .filter((x) => x.food_id && Number.isFinite(x.grams) && x.grams > 0);

  const parsed = recipeSchema.safeParse({
    name: formData.get("name"),
    note: String(formData.get("note") ?? "") || undefined,
    ingredients,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  // Resolver los alimentos: RLS solo deja ver propios + globales; si alguno
  // falta, la receta es inválida (no se inventan macros).
  const uniqueIds = [...new Set(parsed.data.ingredients.map((i) => i.food_id))];
  const { data: foods } = await supabase
    .from("foods")
    .select("id, per_100g")
    .in("id", uniqueIds);
  const byId = new Map(
    (foods ?? []).map((f) => [f.id as string, f.per_100g as MacroBundle]),
  );
  if ((foods ?? []).length !== uniqueIds.length) {
    return { error: "Algún ingrediente no existe o no está autorizado" };
  }

  const totals = computeRecipeTotals(
    parsed.data.ingredients.map((i) => ({
      per100: byId.get(i.food_id) as MacroBundle,
      grams: i.grams,
    })),
  );

  const row = {
    user_id: userId,
    name: parsed.data.name,
    note: parsed.data.note ?? null,
    ingredients: parsed.data.ingredients,
    totals_per_100g: totals.per100g,
  };
  const recipeId = String(formData.get("recipe_id") ?? "");
  const { error } = recipeId
    ? await supabase
        .from("recipes")
        .update(row)
        .eq("id", recipeId)
        .eq("user_id", userId)
    : await supabase.from("recipes").insert(row);
  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  return { ok: recipeId ? "Receta actualizada" : "Receta creada" };
}

export async function deleteRecipe(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Falta el identificador" };
  const { error } = await supabase
    .from("recipes")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/nutrition");
  return { ok: "Receta eliminada" };
}

/** Registra el consumo de una receta (gramos → macros resueltos en servidor). */
export async function logRecipeIntake(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const recipeId = String(formData.get("recipe_id") ?? "");
  const grams = Number(formData.get("grams"));
  const meal = String(formData.get("meal") ?? "");
  const loggedAt =
    String(formData.get("logged_at") ?? "") || new Date().toISOString().slice(0, 10);
  if (!recipeId) return { error: "Falta la receta" };
  if (!Number.isFinite(grams) || grams <= 0) return { error: "Gramos no válidos" };
  if (!meal) return { error: "Falta la comida" };

  const { data: recipe } = await supabase
    .from("recipes")
    .select("totals_per_100g")
    .eq("id", recipeId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!recipe) return { error: "Receta no encontrada" };
  if (!recipe.totals_per_100g) {
    return { error: "La receta aún no tiene totales calculados" };
  }

  const macros = scaleMacros(recipe.totals_per_100g as MacroBundle, grams);
  const { error } = await supabase.from("nutrition_logs").insert({
    user_id: userId,
    logged_at: loggedAt,
    meal,
    food_id: null,
    recipe_id: recipeId,
    grams,
    grams_state: null,
    kcal: macros.kcal ?? 0,
    protein_g: macros.protein_g ?? 0,
    carbs_g: macros.carbs_g ?? 0,
    fat_g: macros.fat_g ?? 0,
    fiber_g: macros.fiber_g ?? null,
    sodium_mg: macros.sodium_mg ?? null,
    potassium_mg: macros.potassium_mg ?? null,
  });
  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { ok: "Ingesta registrada" };
}

// ---------------------------------------------------------------------------
// Plantillas de comidas
// ---------------------------------------------------------------------------

function groupByMeal(
  items: { meal: string; food_id?: string; recipe_id?: string; grams: number }[],
): { meal: string; items: { food_id?: string; recipe_id?: string; grams: number }[] }[] {
  const order: string[] = [];
  const map = new Map<string, { food_id?: string; recipe_id?: string; grams: number }[]>();
  for (const it of items) {
    if (!map.has(it.meal)) {
      map.set(it.meal, []);
      order.push(it.meal);
    }
    map.get(it.meal)!.push({ food_id: it.food_id, recipe_id: it.recipe_id, grams: it.grams });
  }
  return order.map((meal) => ({ meal, items: map.get(meal)! }));
}

/**
 * Crea o actualiza una plantilla. Las filas del formulario son planas
 * (meal + item_ref "food:<uuid>"|"recipe:<uuid>" + gramos); se agrupan por
 * comida preservando el orden de aparición.
 */
export async function saveMealTemplate(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();

  const mealsRaw = formData.getAll("meal").map(String);
  const refs = formData.getAll("item_ref").map(String);
  const gramsList = formData.getAll("item_grams").map((v) => Number(v));

  const items: { meal: string; food_id?: string; recipe_id?: string; grams: number }[] = [];
  for (let i = 0; i < refs.length; i++) {
    const ref = refs[i];
    const grams = gramsList[i];
    const meal = mealsRaw[i];
    if (!ref || !meal || !Number.isFinite(grams) || grams <= 0) continue;
    const parsedItem = mealTemplateItemSchema.safeParse(
      ref.startsWith("food:")
        ? { food_id: ref.slice("food:".length), grams }
        : ref.startsWith("recipe:")
          ? { recipe_id: ref.slice("recipe:".length), grams }
          : { grams },
    );
    if (!parsedItem.success) {
      return { error: parsedItem.error.issues[0]?.message ?? "Ingrediente no válido" };
    }
    items.push({ meal, ...parsedItem.data });
  }
  if (items.length === 0) {
    return { error: "La plantilla necesita al menos un ingrediente válido" };
  }

  const parsed = mealTemplateSchema.safeParse({
    name: formData.get("name"),
    note: String(formData.get("note") ?? "") || undefined,
    meals: groupByMeal(items),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos no válidos" };
  }

  // Verificar que todas las referencias existen y son visibles para el usuario
  const foodIds = [...new Set(items.filter((i) => i.food_id).map((i) => i.food_id!))];
  const recipeIds = [
    ...new Set(items.filter((i) => i.recipe_id).map((i) => i.recipe_id!)),
  ];
  const [{ data: foods }, { data: recipes }] = await Promise.all([
    foodIds.length > 0
      ? supabase.from("foods").select("id").in("id", foodIds)
      : Promise.resolve({ data: [] as { id: string }[] }),
    recipeIds.length > 0
      ? supabase.from("recipes").select("id").in("id", recipeIds).eq("user_id", userId)
      : Promise.resolve({ data: [] as { id: string }[] }),
  ]);
  if ((foods ?? []).length !== foodIds.length || (recipes ?? []).length !== recipeIds.length) {
    return { error: "La plantilla referencia alimentos o recetas que ya no existen" };
  }

  const row = {
    user_id: userId,
    name: parsed.data.name,
    note: parsed.data.note ?? null,
    meals: parsed.data.meals,
  };
  const templateId = String(formData.get("template_id") ?? "");
  const { error } = templateId
    ? await supabase
        .from("meal_templates")
        .update(row)
        .eq("id", templateId)
        .eq("user_id", userId)
    : await supabase.from("meal_templates").insert(row);
  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  return { ok: templateId ? "Plantilla actualizada" : "Plantilla creada" };
}

export async function deleteMealTemplate(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Falta el identificador" };
  const { error } = await supabase
    .from("meal_templates")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) return { error: error.message };
  revalidatePath("/nutrition");
  return { ok: "Plantilla eliminada" };
}

/**
 * Registra un día completo desde una plantilla: expande cada item a una fila
 * de nutrition_logs con macros resueltos en servidor (food → per_100g;
 * recipe → totals_per_100g). Añade filas; no borra las existentes.
 */
export async function logTemplateDay(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const userId = await requireUserId();
  const supabase = await getServerClient();
  const templateId = String(formData.get("template_id") ?? "");
  const loggedAt =
    String(formData.get("logged_at") ?? "") || new Date().toISOString().slice(0, 10);
  if (!templateId) return { error: "Falta la plantilla" };

  const { data: tpl } = await supabase
    .from("meal_templates")
    .select("meals")
    .eq("id", templateId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!tpl) return { error: "Plantilla no encontrada" };

  const meals = (tpl.meals ?? []) as {
    meal: string;
    items: { food_id?: string; recipe_id?: string; grams: number }[];
  }[];
  if (meals.length === 0) return { error: "La plantilla no tiene comidas" };

  const foodIds = [
    ...new Set(meals.flatMap((m) => m.items.map((i) => i.food_id).filter(Boolean) as string[])),
  ];
  const recipeIds = [
    ...new Set(
      meals.flatMap((m) => m.items.map((i) => i.recipe_id).filter(Boolean) as string[]),
    ),
  ];
  const [{ data: foods }, { data: recipes }] = await Promise.all([
    foodIds.length > 0
      ? supabase.from("foods").select("id, per_100g, state_at_100g").in("id", foodIds)
      : Promise.resolve({ data: [] as { id: string; per_100g: MacroBundle; state_at_100g: string | null }[] }),
    recipeIds.length > 0
      ? supabase.from("recipes").select("id, totals_per_100g").in("id", recipeIds)
      : Promise.resolve({ data: [] as { id: string; totals_per_100g: MacroBundle | null }[] }),
  ]);
  if ((foods ?? []).length !== foodIds.length || (recipes ?? []).length !== recipeIds.length) {
    return { error: "La plantilla referencia alimentos o recetas que ya no existen" };
  }

  const foodById = new Map((foods ?? []).map((f) => [f.id as string, f]));
  const recipeById = new Map(
    (recipes ?? []).map((r) => [r.id as string, (r.totals_per_100g ?? {}) as MacroBundle]),
  );
  const foodStateById = new Map(
    (foods ?? []).map((f) => [f.id as string, (f.state_at_100g as string | null) ?? null]),
  );

  const rows: Record<string, unknown>[] = [];
  const allMacros: MacroBundle[] = [];
  for (const m of meals) {
    for (const it of m.items) {
      const per100 = it.food_id
        ? (foodById.get(it.food_id)?.per_100g as MacroBundle | undefined)
        : it.recipe_id
          ? recipeById.get(it.recipe_id)
          : undefined;
      if (!per100) continue; // ya verificado arriba; red de seguridad
      const macros = scaleMacros(per100, it.grams);
      allMacros.push(macros);
      rows.push({
        user_id: userId,
        logged_at: loggedAt,
        meal: m.meal,
        food_id: it.food_id ?? null,
        recipe_id: it.recipe_id ?? null,
        grams: it.grams,
        grams_state: it.food_id ? (foodStateById.get(it.food_id) ?? null) : null,
        kcal: macros.kcal ?? 0,
        protein_g: macros.protein_g ?? 0,
        carbs_g: macros.carbs_g ?? 0,
        fat_g: macros.fat_g ?? 0,
        fiber_g: macros.fiber_g ?? null,
        sodium_mg: macros.sodium_mg ?? null,
        potassium_mg: macros.potassium_mg ?? null,
      });
    }
  }
  if (rows.length === 0) return { error: "La plantilla no tiene ingredientes registrables" };

  const { error } = await supabase.from("nutrition_logs").insert(rows);
  if (error) return { error: error.message };

  const day = sumMacros(allMacros);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return {
    ok: `${rows.length} registros · ${Math.round(day.kcal ?? 0)} kcal · ${Math.round(day.protein_g ?? 0)} g proteína`,
  };
}