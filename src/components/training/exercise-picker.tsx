"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

export interface ExerciseLite {
  id: string;
  name: string;
  primary_muscle: string;
  equipment: string | null;
}

/** Selector de ejercicio con búsqueda (patrón datalist-friendly). */
export function ExercisePicker({
  exercises,
  value,
  onChange,
}: {
  exercises: ExerciseLite[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const selected = exercises.find((e) => e.id === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return exercises.slice(0, 10);
    return exercises
      .filter((e) => e.name.toLowerCase().includes(q) || e.primary_muscle.includes(q))
      .slice(0, 10);
  }, [exercises, query]);

  return (
    <div className="relative">
      {selected ? (
        <button
          type="button"
          onClick={() => {
            onChange(null);
            setQuery("");
          }}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2.5 text-left text-sm"
          title="Cambiar ejercicio"
        >
          <span className="truncate font-medium">
            {selected.name}{" "}
            <span className="text-xs text-ash">· {selected.primary_muscle}</span>
          </span>
          <span className="text-[10px] text-dim">cambiar</span>
        </button>
      ) : (
        <>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-dim" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar ejercicio…"
            className="h-11 w-full rounded-lg border border-edge bg-carbon pr-3 pl-9 text-sm text-bone placeholder:text-dim focus:border-accent-dim focus:outline-none"
            aria-label="Buscar ejercicio"
          />
          {query.trim() !== "" && (
            <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-edge bg-graphite shadow-xl">
              {filtered.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(e.id);
                      setQuery("");
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-steel/60"
                  >
                    <span className="truncate">{e.name}</span>
                    <span className="shrink-0 text-[10px] text-dim">{e.primary_muscle}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}