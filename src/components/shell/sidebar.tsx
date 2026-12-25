"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, Dumbbell } from "lucide-react";
import { NAV_ITEMS } from "./nav-config";
import { cn } from "@/lib/cn";

function NavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Módulos" className="flex flex-col gap-0.5">
      {NAV_ITEMS.map((item) => {
        const active =
          pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
              active
                ? "bg-gold/10 font-medium text-gold"
                : "text-ash hover:bg-steel/60 hover:text-bone",
            )}
          >
            <Icon className="size-[18px] shrink-0" aria-hidden />
            <span className="truncate">{item.label}</span>
            {item.phase > 1 && (
              <span className="ml-auto rounded bg-steel px-1.5 py-0.5 text-[10px] text-dim">
                F{item.phase}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const mobileItems = NAV_ITEMS.filter((i) => i.mobile);

  return (
    <>
      {/* Sidebar escritorio */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-edge bg-carbon/95 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-edge/60 px-4">
          <div className="flex size-8 items-center justify-center rounded-lg border border-gold/30 bg-gold/10">
            <Dumbbell className="size-4 text-gold" aria-hidden />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">BP OS</p>
            <p className="text-[10px] tracking-widest text-gold uppercase">2027</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <NavLinks pathname={pathname} />
        </div>
      </aside>

      {/* Barra superior móvil */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-edge bg-carbon/95 px-4 backdrop-blur lg:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menú"
          className="flex size-10 items-center justify-center rounded-lg text-ash hover:bg-steel/60 hover:text-bone"
        >
          <Menu className="size-5" aria-hidden />
        </button>
        <p className="text-sm font-semibold tracking-tight">
          BP OS <span className="text-gold">2027</span>
        </p>
      </header>

      {/* Drawer móvil */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-void/80 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="animate-rise absolute inset-y-0 left-0 flex w-72 flex-col border-r border-edge bg-carbon">
            <div className="flex h-14 items-center justify-between border-b border-edge/60 px-4">
              <p className="text-sm font-semibold">
                BP OS <span className="text-gold">2027</span>
              </p>
              <button
                onClick={() => setOpen(false)}
                aria-label="Cerrar menú"
                className="flex size-9 items-center justify-center rounded-lg text-ash hover:bg-steel/60"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <NavLinks pathname={pathname} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Bottom nav móvil (5 principales) */}
      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-edge bg-carbon/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {mobileItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]",
                active ? "text-gold" : "text-ash",
              )}
            >
              <Icon className="size-5" aria-hidden />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}