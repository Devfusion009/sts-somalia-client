import { cn } from "@/lib/utils";

/** Display heading scale shared by the signature marketing bands. */
export const DISPLAY_H2 = "font-heading text-[clamp(2.1rem,4.2vw,3.6rem)] leading-[1.02] font-semibold tracking-[-0.04em] text-balance";

/** The italic serif half of a display heading. */
export const SERIF_ACCENT = "font-editorial font-normal italic tracking-[-0.015em]";

/** Small caps label with a leading rule; gold-ruled on dark bands. */
export function Eyebrow({ children, tone = "light", className }: { children: React.ReactNode; tone?: "light" | "dark"; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-center gap-3 text-xs font-semibold tracking-[0.22em] uppercase",
        tone === "dark" ? "text-white/65" : "text-primary",
        className
      )}
    >
      <span className={cn("h-px w-8", tone === "dark" ? "bg-gold-soft/80" : "bg-primary/60")} aria-hidden="true" />
      {children}
    </p>
  );
}
