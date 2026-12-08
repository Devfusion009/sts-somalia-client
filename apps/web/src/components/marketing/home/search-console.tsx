"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BedDouble, Plane, Stamp } from "lucide-react";
import { MosqueIcon } from "@/components/ui/mui-icons";
import { cn } from "@/lib/utils";

type PanelKey = "flights" | "hotels" | "visa" | "umrah";

const TABS: { key: PanelKey; label: string; icon: ReactNode }[] = [
  { key: "flights", label: "Flights", icon: <Plane className="size-4" aria-hidden="true" /> },
  { key: "hotels", label: "Hotels", icon: <BedDouble className="size-4" aria-hidden="true" /> },
  { key: "visa", label: "Visa", icon: <Stamp className="size-4" aria-hidden="true" /> },
  { key: "umrah", label: "Umrah", icon: <MosqueIcon sx={{ fontSize: 17 }} aria-hidden="true" /> },
];

/**
 * Tabbed search for the four bookable services. Every panel stays mounted
 * (hidden when inactive) so switching tabs never loses what was typed.
 */
export function SearchConsole({ panels }: { panels: Record<PanelKey, ReactNode> }) {
  const [active, setActive] = useState<PanelKey>("flights");
  const baseId = useId();
  const tabRefs = useRef<Record<PanelKey, HTMLButtonElement | null>>({ flights: null, hotels: null, visa: null, umrah: null });

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const order = TABS.map((t) => t.key);
    const current = order.indexOf(active);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next =
      e.key === "Home" ? order[0] : e.key === "End" ? order[order.length - 1] : order[(current + step + order.length) % order.length];
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="w-full">
      <div
        role="tablist"
        aria-label="Search by service"
        onKeyDown={onKeyDown}
        className="scrollbar-none -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:inline-flex sm:rounded-full sm:bg-white/10 sm:p-1 sm:ring-1 sm:ring-white/15 sm:backdrop-blur-md"
      >
        {TABS.map((tab) => {
          const selected = tab.key === active;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[tab.key] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.key}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.key)}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                selected
                  ? "bg-white text-ink shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]"
                  : "bg-white/10 text-white/85 hover:bg-white/15 hover:text-white sm:bg-transparent"
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 overflow-visible rounded-[1.5rem] bg-card text-card-foreground shadow-[0_40px_90px_-40px_rgba(0,0,0,0.75)] ring-1 ring-black/5 sm:rounded-[1.75rem]">
        {TABS.map((tab) => (
          <div
            key={tab.key}
            role="tabpanel"
            id={`${baseId}-panel-${tab.key}`}
            aria-labelledby={`${baseId}-tab-${tab.key}`}
            hidden={tab.key !== active}
            className="rounded-[inherit]"
          >
            {panels[tab.key]}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Same footprint as the console, painted while the catalogs load. */
export function SearchConsoleSkeleton() {
  return (
    <div className="w-full" aria-busy="true" aria-label="Loading search">
      <div className="flex gap-1 sm:inline-flex sm:rounded-full sm:bg-white/10 sm:p-1 sm:ring-1 sm:ring-white/15">
        {TABS.map((tab) => (
          <span key={tab.key} className="flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white/60">
            {tab.icon}
            {tab.label}
          </span>
        ))}
      </div>
      <div className="mt-3 h-[8.5rem] rounded-[1.75rem] bg-card/90" />
    </div>
  );
}
