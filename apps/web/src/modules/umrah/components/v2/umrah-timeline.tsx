import { Check } from "lucide-react";
import { UMRAH_CUSTOMER_TIMELINE, type UmrahTimelineKey } from "@sts/shared-types";
import { cn } from "@/lib/utils";

/** Request received → … → Trip completed. Payment never reads as travel confirmation. */
export function UmrahTimeline({ current, closed = false }: { current: UmrahTimelineKey; closed?: boolean }) {
  const at = UMRAH_CUSTOMER_TIMELINE.findIndex((s) => s.key === current);
  return (
    <ol className="grid gap-2 sm:grid-cols-7">
      {UMRAH_CUSTOMER_TIMELINE.map((step, i) => {
        const done = !closed && i < at;
        const active = !closed && i === at;
        return (
          <li key={step.key} className="flex items-center gap-2 sm:flex-col sm:items-start" aria-current={active ? "step" : undefined}>
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary text-primary",
                !done && !active && "text-muted-foreground"
              )}
            >
              {done ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={cn("text-sm", active ? "font-semibold" : done ? "" : "text-muted-foreground")}>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
