import { cn } from "@/lib/utils";

/**
 * Eight-point star lattice (two squares rotated 45°, the khatam motif found
 * across Islamic tilework). Drawn in `currentColor`, so callers set the tone
 * and opacity with text and opacity utilities. `id` must be unique per page.
 */
export function GeometricPattern({ id, className, size = 64 }: { id: string; className?: string; size?: number }) {
  const c = size / 2;
  const s = size * 0.42;
  const o = c - s / 2;
  return (
    <svg className={cn("pointer-events-none", className)} aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="0.8">
            <rect x={o} y={o} width={s} height={s} />
            <rect x={o} y={o} width={s} height={s} transform={`rotate(45 ${c} ${c})`} />
            <circle cx={c} cy={c} r={s * 0.3} />
            <path d={`M0 ${c}H${o - s * 0.2}M${size - o + s * 0.2} ${c}H${size}M${c} 0V${o - s * 0.2}M${c} ${size - o + s * 0.2}V${size}`} />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** Small gold rule with a diamond, used under eyebrows on the dark bands. */
export function OrnamentRule({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 text-gold-soft", className)} aria-hidden="true">
      <span className="h-px w-8 bg-current opacity-70" />
      <span className="size-1.5 rotate-45 bg-current" />
      <span className="h-px w-8 bg-current opacity-70" />
    </span>
  );
}
