import { cn } from "@/lib/cn";
import type { ReactNode } from "react";

type Tone = "gold" | "ok" | "warn" | "bad" | "info" | "neutral";

const tones: Record<Tone, string> = {
  gold: "bg-gold/10 text-gold border-gold/25",
  ok: "bg-ok/10 text-ok border-ok/25",
  warn: "bg-warn/10 text-warn border-warn/25",
  bad: "bg-bad/10 text-bad border-bad/25",
  info: "bg-info/10 text-info border-info/25",
  neutral: "bg-steel text-ash border-edge",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}