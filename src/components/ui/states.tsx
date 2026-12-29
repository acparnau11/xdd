import { cn } from "@/lib/cn";
import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-edge px-6 py-10 text-center",
        className,
      )}
    >
      <Inbox className="size-6 text-dim" aria-hidden />
      <p className="text-sm font-medium text-ash">{title}</p>
      {description && <p className="max-w-sm text-xs text-dim">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-steel/70", className)}
      aria-hidden
    />
  );
}

export function ErrorState({
  title = "Algo ha fallado",
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-bad/30 bg-bad/5 px-6 py-8 text-center">
      <p className="text-sm font-medium text-bad">{title}</p>
      {description && <p className="max-w-sm text-xs text-ash">{description}</p>}
      {onRetry && (
        <button
          onClick={onRetry}
          className="text-xs text-accent underline underline-offset-4 hover:text-accent-bright"
        >
          Reintentar
        </button>
      )}
    </div>
  );
}