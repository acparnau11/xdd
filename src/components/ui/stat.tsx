import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

/**
 * Tile de métrica para dashboards. Muestra valor grande, etiqueta y opcionalmente
 * tendencia/delta. Los datos vacíos se muestran como "—" (nunca se inventa un 0).
 */
export function StatTile({
  label,
  value,
  unit,
  delta,
  deltaGoodWhenUp = true,
  icon,
  className,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  delta?: number | null;
  deltaGoodWhenUp?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  const hasDelta = typeof delta === "number" && Number.isFinite(delta);
  const good = hasDelta ? (deltaGoodWhenUp ? delta >= 0 : delta <= 0) : null;
  return (
    <div
      className={cn(
        "rounded-xl border border-edge bg-carbon p-4 transition-colors hover:border-accent/40",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold tracking-[0.2em] text-ash uppercase">
          {label}
        </span>
        {icon && <span className="text-dim">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="tabular font-display text-4xl font-bold tracking-tight text-bone">
          {value}
        </span>
        {unit && <span className="text-xs text-ash">{unit}</span>}
      </div>
      {hasDelta && (
        <div
          className={cn(
            "mt-1 text-xs tabular",
            good === null ? "text-ash" : good ? "text-ok" : "text-bad",
          )}
        >
          {delta! >= 0 ? "+" : ""}
          {delta!.toFixed(2)}% vs periodo anterior
        </div>
      )}
    </div>
  );
}