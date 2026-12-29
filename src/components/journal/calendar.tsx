"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Calendario mensual del diario. Cada día es un enlace a /journal?date=...
 * Los días con registros se marcan con un punto dorado.
 */
export function JournalCalendar({
  year,
  month,
  selectedDate,
  markedDates,
}: {
  year: number;
  month: number; // 0-11
  selectedDate: string; // YYYY-MM-DD
  markedDates: string[];
}) {
  const firstOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Lunes como primer día (convención europea)
  let startWeekday = firstOfMonth.getDay() - 1;
  if (startWeekday < 0) startWeekday = 6;

  const marked = new Set(markedDates);
  const todayStr = new Date().toISOString().slice(0, 10);
  const monthLabel = firstOfMonth.toLocaleDateString("es-ES", { month: "long", year: "numeric" });

  const prev = new Date(year, month - 1, 1);
  const next = new Date(year, month + 1, 1);
  const prevHref = `/journal?date=${prev.toISOString().slice(0, 10)}`;
  const nextHref = `/journal?date=${next.toISOString().slice(0, 10)}`;

  const cells: (string | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Link href={prevHref} aria-label="Mes anterior" className="flex size-9 items-center justify-center rounded-lg text-ash hover:bg-steel/60 hover:text-bone">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <p className="text-sm font-semibold capitalize">{monthLabel}</p>
        <Link href={nextHref} aria-label="Mes siguiente" className="flex size-9 items-center justify-center rounded-lg text-ash hover:bg-steel/60 hover:text-bone">
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] tracking-wider text-dim uppercase">
        {["L", "M", "X", "J", "V", "S", "D"].map((d) => (
          <div key={d} className="py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, i) =>
          date === null ? (
            <div key={`empty-${i}`} />
          ) : (
            <Link
              key={date}
              href={`/journal?date=${date}`}
              className={cn(
                "relative flex aspect-square items-center justify-center rounded-lg text-sm transition-colors",
                date === selectedDate
                  ? "bg-accent font-semibold text-on-accent"
                  : "hover:bg-steel/60",
                date === todayStr && date !== selectedDate && "ring-1 ring-accent-dim",
              )}
              aria-current={date === selectedDate ? "date" : undefined}
            >
              <span className="tabular">{Number(date.slice(8, 10))}</span>
              {marked.has(date) && date !== selectedDate && (
                <span className="absolute bottom-1 size-1 rounded-full bg-accent" aria-hidden />
              )}
            </Link>
          ),
        )}
      </div>
    </div>
  );
}