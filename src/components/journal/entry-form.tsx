"use client";

import { useFormState, useFormStatus } from "react-dom";
import { saveJournalEntry, type ActionState } from "@/app/(shell)/journal/actions";
import { SelectField, TextArea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" loading={pending}>
      {label}
    </Button>
  );
}

export function JournalEntryForm({
  entryDate,
  initialMood,
  initialPhysicalState,
  initialContent,
}: {
  entryDate: string;
  initialMood?: number | null;
  initialPhysicalState?: string | null;
  initialContent?: string | null;
}) {
  const [state, action] = useFormState<ActionState, FormData>(saveJournalEntry, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="entry_date" value={entryDate} />
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Ánimo (subjetivo, 1-5)" name="mood" defaultValue={initialMood ? String(initialMood) : ""}>
          <option value="">—</option>
          {[1, 2, 3, 4, 5].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </SelectField>
        <TextArea
          label="Estado físico (subjetivo)"
          name="physical_state"
          rows={1}
          defaultValue={initialPhysicalState ?? ""}
          placeholder="agujas, energía, hinchazón…"
        />
      </div>
      <TextArea
        label="Observaciones del día"
        name="content"
        rows={4}
        defaultValue={initialContent ?? ""}
        placeholder="Cómo ha ido el día: entrenamiento, digestión, sueño, dolor…"
      />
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
      <div className="flex justify-end">
        <Submit label="Guardar entrada" />
      </div>
    </form>
  );
}