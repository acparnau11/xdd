import { getServerClient } from "@/lib/supabase/server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { StatTile } from "@/components/ui/stat";
import { QuickLogForm, CustomFoodForm, ActivityQuickForms, type FoodOption } from "@/components/nutrition/forms";
import {
  RecipeBook,
  type RecipeBookRecipe,
  type RecipeBookTemplate,
} from "@/components/nutrition/recipe-book";
import { Flame, Egg, Wheat, Droplets, Footprints } from "lucide-react";

export const metadata = { title: "Nutrición" };

interface NutritionRow {
  meal: string;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
}

const MEAL_LABELS: Record<string, string> = {
  breakfast: "Desayuno",
  mid_morning: "Media mañana",
  lunch: "Comida",
  snack: "Merienda",
  dinner: "Cena",
  late: "Late night",
  other: "Otro",
};

export default async function NutritionPage() {
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const today = new Date().toISOString().slice(0, 10);

  const [{ data: logs }, { data: water }, { data: steps }, { data: foods }, { data: recipesData }, { data: templatesData }] =
    await Promise.all([
      supabase
        .from("nutrition_logs")
        .select("meal, kcal, protein_g, carbs_g, fat_g, fiber_g")
        .eq("user_id", user.id)
        .eq("logged_at", today),
      supabase
        .from("water_logs")
        .select("ml")
        .eq("user_id", user.id)
        .eq("water_date", today)
        .maybeSingle(),
      supabase
        .from("steps_logs")
        .select("steps")
        .eq("user_id", user.id)
        .eq("step_date", today)
        .maybeSingle(),
      supabase
        .from("foods")
        .select("id, name, brand, per_100g, state_at_100g, user_id")
        .or(`user_id.eq.${user.id},user_id.is.null`)
        .order("name")
        .limit(500),
      supabase
        .from("recipes")
        .select("id, name, note, ingredients, totals_per_100g")
        .eq("user_id", user.id)
        .order("name")
        .limit(200),
      supabase
        .from("meal_templates")
        .select("id, name, note, meals")
        .eq("user_id", user.id)
        .order("name")
        .limit(200),
    ]);

  const rows = (logs ?? []) as NutritionRow[];
  const totals = rows.reduce(
    (acc, r) => ({
      kcal: acc.kcal + Number(r.kcal),
      protein: acc.protein + Number(r.protein_g),
      carbs: acc.carbs + Number(r.carbs_g),
      fat: acc.fat + Number(r.fat_g),
      fiber: acc.fiber + (r.fiber_g ? Number(r.fiber_g) : 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  );

  const byMeal = new Map<string, NutritionRow[]>();
  for (const r of rows) {
    const list = byMeal.get(r.meal) ?? [];
    list.push(r);
    byMeal.set(r.meal, list);
  }

  const foodOptions: FoodOption[] = (foods ?? []).map((f) => ({
    id: f.id as string,
    name: f.name as string,
    brand: (f.brand as string) ?? null,
    per_100g: f.per_100g as FoodOption["per_100g"],
    state_at_100g: (f.state_at_100g as string) ?? null,
    isCustom: f.user_id === user.id,
  }));

  // jsonb ya llega parseado; se tipa sin transformaciones defensivas extras.
  const recipeRows: RecipeBookRecipe[] = (recipesData ?? []) as RecipeBookRecipe[];
  const templateRows: RecipeBookTemplate[] = (templatesData ?? []) as RecipeBookTemplate[];
  const recipeOptions = recipeRows.map((r) => ({ id: r.id, name: r.name }));

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Nutrition Center</h1>
        <p className="mt-0.5 text-xs text-ash">
          Los macros se resuelven en servidor desde la base de alimentos — nunca se
          inventan valores. Hoy: {new Date().toLocaleDateString("es-ES")}
        </p>
      </header>

      {/* Totales de hoy */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Kcal hoy" value={totals.kcal.toFixed(0)} icon={<Flame className="size-4" aria-hidden />} />
        <StatTile label="Proteína" value={totals.protein.toFixed(1)} unit="g" icon={<Egg className="size-4" aria-hidden />} />
        <StatTile label="Carbohidratos" value={totals.carbs.toFixed(1)} unit="g" icon={<Wheat className="size-4" aria-hidden />} />
        <StatTile label="Grasa" value={totals.fat.toFixed(1)} unit="g" />
        <StatTile label="Fibra" value={totals.fiber.toFixed(1)} unit="g" />
      </section>

      <section className="grid grid-cols-2 gap-3">
        <StatTile label="Agua hoy" value={((water?.ml as number) ?? 0) ? (((water?.ml as number) / 1000).toFixed(2)) : "0.00"} unit="L" icon={<Droplets className="size-4 text-info" aria-hidden />} />
        <StatTile label="Pasos hoy" value={String((steps?.steps as number) ?? 0)} icon={<Footprints className="size-4" aria-hidden />} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Registro rápido */}
        <Card>
          <CardHeader
            title="Registrar ingesta"
            subtitle={`${foodOptions.length} alimentos disponibles (personalizados + biblioteca global)`}
          />
          <CardBody className="flex flex-col gap-4">
            <QuickLogForm foods={foodOptions} />
            <CustomFoodForm />
          </CardBody>
        </Card>

        {/* Actividad rápida */}
        <Card>
          <CardHeader title="Actividad" subtitle="Pasos e hidratación de hoy" />
          <CardBody>
            <ActivityQuickForms />
          </CardBody>
        </Card>
      </div>

      {/* Recetas y plantillas */}
      <Card>
        <CardHeader
          title="Recetas y plantillas de comidas"
          subtitle="Los macros de las recetas se resuelven en servidor desde los alimentos y se cachean por 100 g. Las plantillas registran un día completo en un clic."
        />
        <CardBody>
          <RecipeBook
            recipes={recipeRows}
            templates={templateRows}
            foodOptions={foodOptions}
            recipeOptions={recipeOptions}
          />
        </CardBody>
      </Card>

      {/* Desglose por comida */}
      <Card>
        <CardHeader title="Desglose de hoy" subtitle={rows.length > 0 ? `${rows.length} registros` : undefined} />
        <CardBody className="flex flex-col gap-4">
          {rows.length === 0 ? (
            <EmptyState
              title="Sin registros de hoy"
              description="Registra tu primera ingesta con el buscador de alimentos. Crea alimentos personalizados con sus valores por 100 g."
            />
          ) : (
            [...byMeal.entries()].map(([meal, items]) => {
              const mealTotals = items.reduce(
                (acc, r) => ({
                  kcal: acc.kcal + Number(r.kcal),
                  protein: acc.protein + Number(r.protein_g),
                  carbs: acc.carbs + Number(r.carbs_g),
                  fat: acc.fat + Number(r.fat_g),
                }),
                { kcal: 0, protein: 0, carbs: 0, fat: 0 },
              );
              return (
                <div key={meal} className="rounded-lg border border-edge bg-carbon/60 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-medium">{MEAL_LABELS[meal] ?? meal}</p>
                    <p className="tabular text-xs text-ash">
                      {mealTotals.kcal.toFixed(0)} kcal · {mealTotals.protein.toFixed(0)}P /{" "}
                      {mealTotals.carbs.toFixed(0)}C / {mealTotals.fat.toFixed(0)}G
                    </p>
                  </div>
                  <p className="text-[11px] text-dim">{items.length} registros</p>
                </div>
              );
            })
          )}
        </CardBody>
      </Card>
    </div>
  );
}