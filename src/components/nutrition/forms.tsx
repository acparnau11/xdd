"use client";

import { useMemo, useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import {
  logNutritionEntry,
  createFood,
  logSteps,
  addWater,
  type ActionState,
} from "@/app/(shell)/nutrition/actions";
import { TextField, SelectField, NumberField } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Search, Plus, Droplets, Footprints } from "lucide-react";

export interface FoodOption {
  id: string;
  name: string;
  brand: string | null;
  per_100g: { kcal?: number; protein_g?: number; carbs_g?: number; fat_g?: number };
  state_at_100g: string | null;
  isCustom: boolean;
}

export function Feedback({ state }: { state: ActionState }) {
  if (state.error)
    return (
      <p className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok" role="status">
        <CheckCircle2 className="size-4" aria-hidden /> {state.ok}
      </p>
    );
  return null;
}

export const MEALS = [
  { value: "breakfast", label: "Desayuno" },
  { value: "mid_morning", label: "Media mañana" },
  { value: "lunch", label: "Comida" },
  { value: "snack", label: "Merienda" },
  { value: "dinner", label: "Cena" },
  { value: "late", label: "Late night" },
  { value: "other", label: "Otro" },
];

/** Registro rápido: buscar alimento → gramos → comida → registrar. */
export function QuickLogForm({ foods }: { foods: FoodOption[] }) {
  const [state, action] = useFormState<ActionState, FormData>(logNutritionEntry, {});
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? foods.filter(
          (f) =>
            f.name.toLowerCase().includes(q) ||
            (f.brand ?? "").toLowerCase().includes(q),
        )
      : foods;
    return list.slice(0, 8);
  }, [foods, search]);

  const selected = foods.find((f) => f.id === selectedId);

  function selectAndFocus(food: FoodOption) {
    setSelectedId(food.id);
    setSearch("");
    // enfocar el campo de gramos
    const el = document.querySelector<HTMLInputElement>('input[name="grams"]');
    el?.focus();
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="food_id" value={selectedId ?? ""} />
      <input type="hidden" name="logged_at" value={new Date().toISOString().slice(0, 10)} />

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dim" aria-hidden />
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setSelectedId(null);
          }}
          placeholder="Buscar alimento (nombre o marca)…"
          className="h-10 w-full rounded-lg border border-edge bg-carbon pr-3 pl-9 text-sm text-bone placeholder:text-dim focus:border-accent-dim focus:outline-none"
          aria-label="Buscar alimento"
        />
        {search.trim() !== "" && !selectedId && (
          <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-edge bg-graphite shadow-xl">
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-xs text-dim">
                Sin resultados. Crea el alimento personalizado abajo.
              </li>
            )}
            {filtered.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => selectAndFocus(f)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-steel/60"
                >
                  <span className="truncate">
                    {f.name}
                    {f.brand && <span className="ml-1 text-xs text-dim">· {f.brand}</span>}
                  </span>
                  <span className="tabular shrink-0 text-[11px] text-ash">
                    {f.per_100g.kcal ?? 0} kcal · {f.per_100g.protein_g ?? 0}P/{f.per_100g.carbs_g ?? 0}C/
                    {f.per_100g.fat_g ?? 0}G
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected && (
        <div className="flex items-center gap-2 rounded-lg border border-accent/25 bg-accent/5 px-3 py-2">
          <Badge tone="accent">{selected.name}</Badge>
          {selected.brand && <span className="text-xs text-ash">{selected.brand}</span>}
          <span className="ml-auto text-[11px] text-dim">
            {selected.per_100g.kcal ?? 0} kcal/100g
            {selected.state_at_100g && ` · ${selected.state_at_100g}`}
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <NumberField label="Gramos" name="grams" inputMode="decimal" step="0.1" placeholder="0" required />
        <SelectField label="Comida" name="meal" defaultValue="breakfast">
          {MEALS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </SelectField>
        <div className="flex items-end">
          <SubmitButton label="Registrar" />
        </div>
      </div>

      <Feedback state={state} />
    </form>
  );
}

/** Botón de envío que refleja el pending de SU formulario vía useFormStatus. */
export function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending} className="w-full">
      <Plus className="size-4" aria-hidden /> {label}
    </Button>
  );
}

/** Crear alimento personalizado. */
export function CustomFoodForm() {
  const [state, action] = useFormState<ActionState, FormData>(createFood, {});
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Plus className="size-4" aria-hidden /> Añadir alimento personalizado
      </Button>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3 rounded-lg border border-edge bg-carbon/60 p-3">
      <p className="text-xs font-semibold tracking-wide text-ash uppercase">
        Nuevo alimento (por 100 g)
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <TextField label="Nombre" name="name" required className="col-span-2" />
        <TextField label="Marca" name="brand" />
        <TextField label="Categoría" name="category" placeholder="proteína, carbo…" />
        <NumberField label="Kcal" name="per_100g_kcal" step="0.1" required />
        <NumberField label="Proteína (g)" name="per_100g_protein_g" step="0.1" required />
        <NumberField label="Carbs (g)" name="per_100g_carbs_g" step="0.1" required />
        <NumberField label="Grasa (g)" name="per_100g_fat_g" step="0.1" required />
        <NumberField label="Fibra (g)" name="per_100g_fiber_g" step="0.1" />
        <NumberField label="Sodio (mg)" name="per_100g_sodium_mg" step="1" />
        <NumberField label="Potasio (mg)" name="per_100g_potassium_mg" step="1" />
        <SelectField label="Estado" name="state_at_100g" defaultValue="raw">
          <option value="raw">Crudo</option>
          <option value="cooked">Cocinado</option>
          <option value="dry">Seco</option>
        </SelectField>
      </div>
      <Feedback state={state} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" type="button" onClick={() => setOpen(false)}>
          Cancelar
        </Button>
        <SubmitButton label="Crear alimento" />
      </div>
    </form>
  );
}

/** Registro de pasos + agua. */
export function ActivityQuickForms() {
  const [stepsState, stepsAction] = useFormState<ActionState, FormData>(logSteps, {});
  const [waterState, waterAction] = useFormState<ActionState, FormData>(addWater, {});

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <form action={stepsAction} className="flex flex-col gap-3 rounded-lg border border-edge bg-carbon/60 p-3">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-ash uppercase">
          <Footprints className="size-4 text-accent-dim" aria-hidden /> Pasos de hoy
        </p>
        <div className="flex gap-2">
          <input type="hidden" name="step_date" value={new Date().toISOString().slice(0, 10)} />
          <NumberField label="Pasos" name="steps" className="flex-1" placeholder="0" required />
          <div className="flex items-end">
            <SubmitButton label="Guardar" />
          </div>
        </div>
        <Feedback state={stepsState} />
      </form>

      <form action={waterAction} className="flex flex-col gap-3 rounded-lg border border-edge bg-carbon/60 p-3">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-ash uppercase">
          <Droplets className="size-4 text-info" aria-hidden /> Agua
        </p>
        <div className="flex flex-wrap gap-2">
          {[250, 500].map((ml) => (
            <button
              key={ml}
              type="submit"
              name="ml"
              value={ml}
              className="rounded-lg border border-edge bg-steel px-4 py-2 text-sm text-bone transition-colors hover:border-info/50 hover:text-info"
            >
              +{ml} ml
            </button>
          ))}
        </div>
        <Feedback state={waterState} />
      </form>
    </div>
  );
}