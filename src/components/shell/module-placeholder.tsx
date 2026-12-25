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
      <div className="flex size-14 items-center justify-center rounded-2xl border border-edge bg-graphite">
        <Construction className="size-6 text-gold-dim" aria-hidden />
      </div>
      <div>
        <h1 className="text-lg font-semibold">{module}</h1>
        <p className="mt-1 max-w-md text-sm text-ash">{description}</p>
      </div>
      <p className="rounded-full border border-gold/25 bg-gold/10 px-3 py-1 text-xs font-medium text-gold">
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