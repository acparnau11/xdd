"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import { Plus, Trash2, Pencil, X } from "lucide-react";
import {
  saveRecipe,
  deleteRecipe,
  saveMealTemplate,
  deleteMealTemplate,
  logRecipeIntake,
  logTemplateDay,
  type ActionState,
} from "@/app/(shell)/nutrition/recipe-actions";
import { MEALS, Feedback, SubmitButton } from "./forms";
import type { FoodOption } from "./forms";
import { TextField, SelectField, NumberField } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import type { MacroBundle } from "@/lib/nutrition/recipes";

export interface RecipeBookRecipe {
  id: string;
  name: string;
  note: string | null;
  ingredients: { food_id: string; grams: number }[];
  totals_per_100g: MacroBundle | null;
}

export interface RecipeBookTemplate {
  id: string;
  name: string;
  note: string | null;
  meals: { meal: string; items: { food_id?: string; recipe_id?: string; grams: number }[] }[];
}

const MEAL_LABEL: Record<string, string> = Object.fromEntries(
  MEALS.map((m) => [m.value, m.label]),
);

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function MacrosLine({ m }: { m: MacroBundle | null }) {
  if (!m || m.kcal == null) {
    return <span className="text-[11px] text-dim">Sin macros resueltos</span>;
  }
  return (
    <span className="tabular text-[11px] text-ash">
      {Math.round(m.kcal)} kcal/100 g · {m.protein_g ?? 0}P / {m.carbs_g ?? 0}C / {m.fat_g ?? 0}G
    </span>
  );
}

/** Registro de consumo de una receta: gramos + comida + fecha. */
function RecipeIntakeForm({ recipeId }: { recipeId: string }) {
  const [state, action] = useFormState<ActionState, FormData>(logRecipeIntake, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-2 border-t border-edge/40 pt-2">
      <input type="hidden" name="recipe_id" value={recipeId} />
      <NumberField
        label="Gramos"
        name="grams"
        inputMode="decimal"
        step="0.1"
        placeholder="0"
        required
        className="w-24"
      />
      <SelectField label="Comida" name="meal" defaultValue="breakfast" className="w-36">
        {MEALS.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </SelectField>
      <TextField label="Fecha" name="logged_at" type="date" defaultValue={today()} className="w-40" />
      <SubmitButton label="Registrar" />
      <div className="w-full">
        <Feedback state={state} />
      </div>
    </form>
  );
}

/** Registro de un día completo desde una plantilla. */
function TemplateDayForm({ templateId }: { templateId: string }) {
  const [state, action] = useFormState<ActionState, FormData>(logTemplateDay, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-2 border-t border-edge/40 pt-2">
      <input type="hidden" name="template_id" value={templateId} />
      <TextField label="Fecha" name="logged_at" type="date" defaultValue={today()} className="w-40" />
      <SubmitButton label="Registrar día" />
      <div className="w-full">
        <Feedback state={state} />
      </div>
    </form>
  );
}

function DeleteButton({
  action,
  id,
  label,
}: {
  /** Dispatch de useFormState: recibe el FormData del formulario. */
  action: (payload: FormData) => void;
  id: string;
  label: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(`¿Eliminar "${label}"? Esta acción no se puede deshacer.`)) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" size="sm" aria-label={`Eliminar ${label}`}>
        <Trash2 className="size-4 text-bad" aria-hidden />
      </Button>
    </form>
  );
}

function RecipeEditor({
  initial,
  foodOptions,
  onClose,
}: {
  initial: RecipeBookRecipe | null;
  foodOptions: FoodOption[];
  onClose: () => void;
}) {
  const [state, action] = useFormState<ActionState, FormData>(saveRecipe, {});
  const [rows, setRows] = useState<{ food_id: string; grams: string }[]>(
    initial && initial.ingredients.length > 0
      ? initial.ingredients.map((i) => ({ food_id: i.food_id, grams: String(i.grams) }))
      : foodOptions.length > 0
        ? [{ food_id: foodOptions[0].id, grams: "100" }]
        : [],
  );

  const setRow = (idx: number, patch: Partial<{ food_id: string; grams: string }>) =>
    setRows((rs) => rs.map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-lg border border-accent/25 bg-accent/5 p-3"
    >
      <p className="text-xs font-semibold tracking-wide text-accent uppercase">
        {initial ? `Editar receta: ${initial.name}` : "Nueva receta"}
      </p>
      <input type="hidden" name="recipe_id" value={initial?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Nombre" name="name" defaultValue={initial?.name ?? ""} required />
        <TextField label="Nota" name="note" defaultValue={initial?.note ?? ""} />
      </div>
      <div className="flex flex-col gap-2">
        {rows.map((r, idx) => (
          <div key={idx} className="flex items-end gap-2">
            <SelectField
              label={idx === 0 ? "Ingrediente" : undefined}
              name="ingredient_food_id"
              value={r.food_id}
              onChange={(e) => setRow(idx, { food_id: e.target.value })}
              className="flex-1"
            >
              {foodOptions.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                  {f.brand ? ` · ${f.brand}` : ""} ({f.per_100g.kcal ?? 0} kcal/100 g)
                </option>
              ))}
            </SelectField>
            <NumberField
              label={idx === 0 ? "Gramos" : undefined}
              name="ingredient_grams"
              value={r.grams}
              onChange={(e) => setRow(idx, { grams: e.target.value })}
              inputMode="decimal"
              step="0.1"
              className="w-28"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Quitar ingrediente"
              onClick={() => setRows((rs) => rs.filter((_, i) => i !== idx))}
            >
              <X className="size-4" aria-hidden />
            </Button>
          </div>
        ))}
        {rows.length === 0 && (
          <p className="text-xs text-dim">
            Sin ingredientes. Añade al menos uno (deben existir en la biblioteca o ser tuyos).
          </p>
        )}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() =>
            setRows((rs) => [...rs, { food_id: foodOptions[0]?.id ?? "", grams: "100" }])
          }
        >
          <Plus className="size-4" aria-hidden /> Añadir ingrediente
        </Button>
      </div>
      <Feedback state={state} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" type="button" onClick={onClose}>
          Cerrar
        </Button>
        <SubmitButton label="Guardar receta" />
      </div>
    </form>
  );
}

function TemplateEditor({
  initial,
  foodOptions,
  recipeOptions,
  onClose,
}: {
  initial: RecipeBookTemplate | null;
  foodOptions: FoodOption[];
  recipeOptions: { id: string; name: string }[];
  onClose: () => void;
}) {
  const [state, action] = useFormState<ActionState, FormData>(saveMealTemplate, {});
  const [rows, setRows] = useState<{ meal: string; ref: string; grams: string }[]>(
    initial
      ? initial.meals.flatMap((m) =>
          m.items.map((it) => ({
            meal: m.meal,
            ref: it.food_id ? `food:${it.food_id}` : `recipe:${it.recipe_id ?? ""}`,
            grams: String(it.grams),
          })),
        )
      : foodOptions.length > 0 || recipeOptions.length > 0
        ? [{ meal: "breakfast", ref: "", grams: "100" }]
        : [],
  );

  const setRow = (idx: number, patch: Partial<{ meal: string; ref: string; grams: string }>) =>
    setRows((rs) => rs.map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-lg border border-accent/25 bg-accent/5 p-3"
    >
      <p className="text-xs font-semibold tracking-wide text-accent uppercase">
        {initial ? `Editar plantilla: ${initial.name}` : "Nueva plantilla"}
      </p>
      <input type="hidden" name="template_id" value={initial?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Nombre" name="name" defaultValue={initial?.name ?? ""} required />
        <TextField label="Nota" name="note" defaultValue={initial?.note ?? ""} />
      </div>
      <div className="flex flex-col gap-2">
        {rows.map((r, idx) => (
          <div key={idx} className="flex items-end gap-2">
            <SelectField
              label={idx === 0 ? "Comida" : undefined}
              name="meal"
              value={r.meal}
              onChange={(e) => setRow(idx, { meal: e.target.value })}
              className="w-36"
            >
              {MEALS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </SelectField>
            <SelectField
              label={idx === 0 ? "Ingrediente" : undefined}
              name="item_ref"
              value={r.ref}
              onChange={(e) => setRow(idx, { ref: e.target.value })}
              className="flex-1"
            >
              <option value="">— Selecciona —</option>
              <optgroup label="Alimentos">
                {foodOptions.map((f) => (
                  <option key={f.id} value={`food:${f.id}`}>
                    {f.name}
                    {f.brand ? ` · ${f.brand}` : ""}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Recetas">
                {recipeOptions.map((r2) => (
                  <option key={r2.id} value={`recipe:${r2.id}`}>
                    {r2.name}
                  </option>
                ))}
              </optgroup>
            </SelectField>
            <NumberField
              label={idx === 0 ? "Gramos" : undefined}
              name="item_grams"
              value={r.grams}
              onChange={(e) => setRow(idx, { grams: e.target.value })}
              inputMode="decimal"
              step="0.1"
              className="w-28"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label="Quitar ingrediente"
              onClick={() => setRows((rs) => rs.filter((_, i) => i !== idx))}
            >
              <X className="size-4" aria-hidden />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() =>
            setRows((rs) => [...rs, { meal: "breakfast", ref: "", grams: "100" }])
          }
        >
          <Plus className="size-4" aria-hidden /> Añadir ingrediente
        </Button>
      </div>
      <Feedback state={state} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" type="button" onClick={onClose}>
          Cerrar
        </Button>
        <SubmitButton label="Guardar plantilla" />
      </div>
    </form>
  );
}

export function RecipeBook({
  recipes,
  templates,
  foodOptions,
  recipeOptions,
}: {
  recipes: RecipeBookRecipe[];
  templates: RecipeBookTemplate[];
  foodOptions: FoodOption[];
  recipeOptions: { id: string; name: string }[];
}) {
  const [editingRecipe, setEditingRecipe] = useState<RecipeBookRecipe | "new" | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<RecipeBookTemplate | "new" | null>(null);
  const [recipeState, recipeAction] = useFormState<ActionState, FormData>(deleteRecipe, {});
  const [templateState, templateAction] = useFormState<ActionState, FormData>(deleteMealTemplate, {});

  const foodName = (id: string) => foodOptions.find((f) => f.id === id)?.name ?? "alimento";

  return (
    <div className="flex flex-col gap-5">
      {/* ---------------- Recetas ---------------- */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wide text-ash uppercase">
            Recetas ({recipes.length})
          </p>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={() => setEditingRecipe(editingRecipe === "new" ? null : "new")}
          >
            <Plus className="size-4" aria-hidden /> Nueva receta
          </Button>
        </div>

        {editingRecipe && (
          <RecipeEditor
            key={editingRecipe === "new" ? "new" : editingRecipe.id}
            initial={editingRecipe === "new" ? null : editingRecipe}
            foodOptions={foodOptions}
            onClose={() => setEditingRecipe(null)}
          />
        )}

        {recipes.length === 0 && !editingRecipe ? (
          <EmptyState
            title="Sin recetas"
            description="Crea una receta combinando alimentos de tu biblioteca; los macros se resuelven y cachean por 100 g en servidor."
          />
        ) : (
          <div className="grid gap-2">
            {recipes.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-2 rounded-lg border border-edge bg-carbon/60 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-bone">{r.name}</p>
                    {r.note && <p className="text-xs text-ash">{r.note}</p>}
                    <MacrosLine m={r.totals_per_100g} />
                    <p className="text-[11px] text-dim">
                      {r.ingredients.length} ingredientes:{" "}
                      {r.ingredients
                        .slice(0, 4)
                        .map((i) => `${foodName(i.food_id)} (${i.grams} g)`)
                        .join(" · ")}
                      {r.ingredients.length > 4 ? " · …" : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      aria-label={`Editar ${r.name}`}
                      onClick={() => setEditingRecipe(r)}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </Button>
                    <DeleteButton action={recipeAction} id={r.id} label={r.name} />
                  </div>
                </div>
                <RecipeIntakeForm recipeId={r.id} />
              </div>
            ))}
            {recipeState.error && (
              <p className="text-xs text-bad" role="alert">
                {recipeState.error}
              </p>
            )}
          </div>
        )}
      </section>

      {/* ---------------- Plantillas ---------------- */}
      <section className="flex flex-col gap-2 border-t border-edge/60 pt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wide text-ash uppercase">
            Plantillas de comidas ({templates.length})
          </p>
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={() => setEditingTemplate(editingTemplate === "new" ? null : "new")}
          >
            <Plus className="size-4" aria-hidden /> Nueva plantilla
          </Button>
        </div>

        {editingTemplate && (
          <TemplateEditor
            key={editingTemplate === "new" ? "new" : editingTemplate.id}
            initial={editingTemplate === "new" ? null : editingTemplate}
            foodOptions={foodOptions}
            recipeOptions={recipeOptions}
            onClose={() => setEditingTemplate(null)}
          />
        )}

        {templates.length === 0 && !editingTemplate ? (
          <EmptyState
            title="Sin plantillas"
            description="Agrupa tus comidas habituales (alimentos y recetas) y regístralas en un clic."
          />
        ) : (
          <div className="grid gap-2">
            {templates.map((t) => (
              <div
                key={t.id}
                className="flex flex-col gap-2 rounded-lg border border-edge bg-carbon/60 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-bone">{t.name}</p>
                    {t.note && <p className="text-xs text-ash">{t.note}</p>}
                    <p className="text-[11px] text-dim">
                      {t.meals
                        .map((m) => `${MEAL_LABEL[m.meal] ?? m.meal}: ${m.items.length}`)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      aria-label={`Editar ${t.name}`}
                      onClick={() => setEditingTemplate(t)}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </Button>
                    <DeleteButton action={templateAction} id={t.id} label={t.name} />
                  </div>
                </div>
                <TemplateDayForm templateId={t.id} />
              </div>
            ))}
            {templateState.error && (
              <p className="text-xs text-bad" role="alert">
                {templateState.error}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}