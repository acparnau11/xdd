"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ExerciseLite } from "./session-logger";

export interface ExerciseFull extends ExerciseLite {
  secondary_muscles: string[] | null;
  equipment: string | null;
  movement_type: string | null;
  technique: string | null;
  variants: string[] | null;
}

/** Biblioteca de ejercicios: búsqueda + filtro por grupo muscular. */
export function ExerciseLibrary({ exercises }: { exercises: ExerciseFull[] }) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<string>("");

  const muscles = useMemo(() => {
    const set = new Set<string>();
    for (const e of exercises) set.add(e.primary_muscle);
    return [...set].sort();
  }, [exercises]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((e) => {
      const matchQuery =
        !q ||
        e.name.toLowerCase().includes(q) ||
        (e.secondary_muscles ?? []).some((m) => m.includes(q)) ||
        (e.equipment ?? "").includes(q);
      const matchMuscle = !muscle || e.primary_muscle === muscle;
      return matchQuery && matchMuscle;
    });
  }, [exercises, query, muscle]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dim" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar ejercicio…"
            className="h-10 w-full rounded-lg border border-edge bg-carbon pr-3 pl-9 text-sm text-bone placeholder:text-dim focus:border-accent-dim focus:outline-none"
            aria-label="Buscar ejercicio"
          />
        </div>
        <select
          value={muscle}
          onChange={(e) => setMuscle(e.target.value)}
          className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone focus:border-accent-dim focus:outline-none"
          aria-label="Filtrar por grupo muscular"
        >
          <option value="">Todos los grupos</option>
          {muscles.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      <p className="text-[11px] text-dim">{filtered.length} ejercicios</p>

      <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto pr-1">
        {filtered.map((e) => (
          <li key={e.id} className="rounded-lg border border-edge bg-carbon/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{e.name}</span>
              <Badge tone="accent">{e.primary_muscle}</Badge>
              {e.equipment && <Badge>{e.equipment}</Badge>}
              {e.movement_type && <Badge>{e.movement_type}</Badge>}
            </div>
            {e.technique && <p className="mt-1 text-xs text-ash">{e.technique}</p>}
            {e.variants && e.variants.length > 0 && (
              <p className="mt-1 text-[11px] text-dim">Variantes: {e.variants.join(" · ")}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}