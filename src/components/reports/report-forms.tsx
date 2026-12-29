"use client";

import { useFormState, useFormStatus } from "react-dom";
import { generateReportAction, generateWeeklyAiReviewAction, setReportAcceptance, type ActionState } from "@/app/(shell)/reports/actions";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/input";
import { CheckCircle2, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";

const today = new Date().toISOString().slice(0, 10);

function firstDayOfMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export function GenerateReportForm() {
  const [state, action] = useFormState<ActionState, FormData>(generateReportAction, {});
  const { pending } = useFormStatus();

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <SelectField label="Tipo de periodo" name="period_type" defaultValue="monthly">
          <option value="weekly">Semanal</option>
          <option value="monthly">Mensual</option>
          <option value="quarterly">Trimestral</option>
          <option value="annual">Anual</option>
          <option value="custom">Personalizado</option>
        </SelectField>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium tracking-wide text-ash uppercase">Desde</span>
          <input
            type="date"
            name="start"
            defaultValue={firstDayOfMonth()}
            required
            className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone focus:border-accent-dim focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium tracking-wide text-ash uppercase">Hasta</span>
          <input
            type="date"
            name="end"
            defaultValue={today}
            required
            className="h-10 rounded-lg border border-edge bg-carbon px-3 text-sm text-bone focus:border-accent-dim focus:outline-none"
          />
        </label>
        <div className="flex items-end">
          <Button type="submit" loading={pending} className="w-full">
            Generar informe
          </Button>
        </div>
      </div>
      {state.error && (
        <p className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok" role="status">
          <CheckCircle2 className="size-4" aria-hidden /> {state.ok}
        </p>
      )}
    </form>
  );
}

/**
 * Revisión semanal con IA (Fase 4): hechos/tendencias deterministas +
 * hipótesis/recomendaciones/huecos generados por el modelo (salida estructurada).
 * El informe resultante queda pendiente de aceptación del atleta.
 */
export function AiWeeklyReviewForm() {
  const [state, action] = useFormState<ActionState, FormData>(generateWeeklyAiReviewAction, {});
  const { pending } = useFormStatus();

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" loading={pending}>
          <Sparkles className="size-4" aria-hidden /> Generar revisión semanal IA
        </Button>
        <p className="text-xs text-dim">
          Últimos 7 días. Los hechos medidos son deterministas; la IA solo aporta
          hipótesis, recomendaciones y huecos de datos.
        </p>
      </div>
      {state.error && (
        <p className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-xs text-bad" role="alert">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok" role="status">
          <CheckCircle2 className="size-4" aria-hidden /> {state.ok}
        </p>
      )}
    </form>
  );
}

export function AcceptanceButtons({
  id,
  accepted,
}: {
  id: string;
  accepted: boolean | null;
}) {
  const [state, action] = useFormState<ActionState, FormData>(setReportAcceptance, {});
  const { pending } = useFormStatus();

  if (accepted !== null) {
    return state.error ? <p className="text-xs text-bad">{state.error}</p> : null;
  }

  return (
    <div className="flex items-center gap-2">
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="accepted" value="true" />
        <Button type="submit" variant="secondary" size="sm" loading={pending}>
          <ThumbsUp className="size-3.5" aria-hidden /> Aceptar
        </Button>
      </form>
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="accepted" value="false" />
        <Button type="submit" variant="ghost" size="sm" loading={pending}>
          <ThumbsDown className="size-3.5" aria-hidden /> Rechazar
        </Button>
      </form>
    </div>
  );
}