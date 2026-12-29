import Link from "next/link";
import { Construction } from "lucide-react";

/**
 * Página honesta para módulos planificados aún no implementados.
 * Nunca simula funcionalidad: informa de la fase en que está.
 */
export function ModulePlaceholder({
  module,
  phase,
  description,
}: {
  module: string;
  phase: number;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center animate-rise">
      <div className="flex size-14 items-center justify-center rounded-lg border border-edge bg-graphite">
        <Construction className="size-6 text-accent-dim" aria-hidden />
      </div>
      <div>
        <h1 className="font-display text-xl font-extrabold tracking-tight uppercase">
          {module}
        </h1>
        <p className="mt-1 max-w-md text-sm text-ash">{description}</p>
      </div>
      <p className="rounded-[3px] border border-accent/25 bg-accent/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-accent">
        En desarrollo — Fase {phase}
      </p>
      <Link
        href="/dashboard"
        className="text-xs text-ash underline underline-offset-4 hover:text-bone"
      >
        Volver al dashboard
      </Link>
    </div>
  );
}