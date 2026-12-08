import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowUpRight, Plane } from "lucide-react";
import { packageTier, type PackageCardData } from "@/modules/umrah/components/package-card";
import { cn } from "@/lib/utils";

/** Packages with a scheduled departure first, soonest first; undated ones keep catalog order after them. */
export function byNextDeparture(packages: PackageCardData[]) {
  return [...packages].sort((a, b) => {
    const da = a.nextDeparture?.departure_date;
    const db = b.nextDeparture?.departure_date;
    if (da && db) return da.localeCompare(db);
    if (da) return -1;
    if (db) return 1;
    return 0;
  });
}

function seats(pkg: PackageCardData) {
  const next = pkg.nextDeparture;
  if (!next) return null;
  const left = Math.max(0, next.total_seats - next.booked_seats - next.offline_seats);
  return { left, total: next.total_seats };
}

function distance(pkg: PackageCardData, city: "makkah" | "madinah") {
  const m = pkg.hotels.find((h) => h.city === city)?.distance_to_haram_m;
  if (m == null) return null;
  return m >= 1000 ? `${(m / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })} km` : `${m.toLocaleString("en-US")} m`;
}

/** Amount only; the currency code is set separately at a smaller size. */
function wholeNumber(amount: number) {
  return amount.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

/**
 * A departures-board list of group packages: the date leads, because the date
 * is what a family plans around; tier, hotel distance and seats follow.
 */
export function DepartureBoard({
  packages,
  tone = "dark",
  className,
}: {
  packages: PackageCardData[];
  tone?: "dark" | "light";
  className?: string;
}) {
  const dark = tone === "dark";
  return (
    <ol className={cn("divide-y", dark ? "divide-white/10" : "divide-border", className)}>
      {packages.map((pkg) => {
        const date = pkg.nextDeparture ? parseISO(pkg.nextDeparture.departure_date) : null;
        const s = seats(pkg);
        const tier = packageTier(pkg);
        const makkah = distance(pkg, "makkah");
        const madinah = distance(pkg, "madinah");
        const fill = s && s.total > 0 ? Math.min(100, Math.round(((s.total - s.left) / s.total) * 100)) : 0;
        return (
          <li key={pkg.id}>
            <Link
              href={`/umrah/${pkg.slug}`}
              className={cn(
                "group grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-4 py-5 transition-colors sm:grid-cols-[4.75rem_minmax(0,1fr)_auto] sm:gap-x-6 sm:px-6 lg:grid-cols-[4.75rem_minmax(0,1fr)_8.5rem_auto]",
                "focus-visible:outline-2 focus-visible:-outline-offset-2",
                dark ? "hover:bg-white/[0.04] focus-visible:outline-gold-soft" : "hover:bg-secondary/50 focus-visible:outline-primary"
              )}
            >
              <span
                className={cn(
                  "row-span-2 flex flex-col items-center justify-center self-stretch rounded-2xl py-2 text-center sm:row-span-1",
                  dark ? "bg-white/[0.06] ring-1 ring-white/10" : "bg-pine text-white"
                )}
              >
                {date ? (
                  <>
                    <span className="text-[0.6875rem] font-semibold tracking-[0.16em] text-gold-soft uppercase">{format(date, "MMM")}</span>
                    <span className="font-editorial text-[2.1rem] leading-none">{format(date, "d")}</span>
                    <span className={cn("mt-0.5 text-[0.6875rem] tabular-nums", dark ? "text-white/50" : "text-white/60")}>{format(date, "yyyy")}</span>
                  </>
                ) : (
                  <span className="px-1 text-[0.6875rem] leading-tight font-semibold text-gold-soft">Dates on request</span>
                )}
              </span>

              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[0.6875rem] font-semibold tracking-wide",
                      dark ? "bg-gold-soft/15 text-gold-soft" : "bg-secondary text-secondary-foreground"
                    )}
                  >
                    {tier.label}
                  </span>
                  {pkg.originIata && pkg.destinationIata ? (
                    <span className={cn("flex items-center gap-1.5 text-xs font-medium tabular-nums", dark ? "text-white/55" : "text-muted-foreground")}>
                      {pkg.originIata}
                      <Plane className="size-3 rotate-45" aria-hidden="true" />
                      {pkg.destinationIata}
                    </span>
                  ) : null}
                </span>
                <span
                  className={cn(
                    "mt-1.5 block truncate font-heading text-base font-semibold tracking-tight sm:text-lg",
                    dark ? "text-white group-hover:text-gold-soft" : "text-foreground group-hover:text-primary"
                  )}
                >
                  {pkg.name}
                </span>
                <span className={cn("mt-1 block text-[0.8125rem]", dark ? "text-white/60" : "text-muted-foreground")}>
                  {pkg.duration_days} days
                  {makkah ? ` · Makkah ${makkah}` : ""}
                  {madinah ? ` · Madinah ${madinah}` : ""}
                  {makkah || madinah ? " from the Haram" : ""}
                </span>
              </span>

              {s ? (
                <span className="col-start-2 hidden lg:col-start-auto lg:block">
                  <span className={cn("flex items-baseline justify-between text-xs", dark ? "text-white/60" : "text-muted-foreground")}>
                    <span>Seats</span>
                    <span className={cn("font-semibold tabular-nums", s.left <= 5 ? "text-brand-accent" : dark ? "text-white" : "text-foreground")}>
                      {s.left === 0 ? "Sold out" : `${s.left} left`}
                    </span>
                  </span>
                  <span className={cn("mt-2 block h-1 overflow-hidden rounded-full", dark ? "bg-white/10" : "bg-border")}>
                    <span className={cn("block h-full rounded-full", dark ? "bg-gold-soft" : "bg-primary")} style={{ width: `${fill}%` }} />
                  </span>
                </span>
              ) : (
                <span className="hidden lg:block" />
              )}

              <span className="col-start-2 flex items-center justify-between gap-4 sm:col-start-auto sm:justify-end">
                <span className="sm:text-right">
                  <span className={cn("block text-[0.6875rem]", dark ? "text-white/50" : "text-muted-foreground")}>From, per pilgrim</span>
                  <span className={cn("font-heading text-xl font-bold tracking-tight tabular-nums", dark ? "text-white" : "text-foreground")}>
                    <span className={cn("mr-1 text-xs font-semibold", dark ? "text-gold-soft" : "text-primary")}>{pkg.currency}</span>
                    {wholeNumber(pkg.base_price)}
                  </span>
                </span>
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full transition-colors",
                    dark ? "bg-white/10 text-white group-hover:bg-gold-soft group-hover:text-ink" : "bg-secondary text-primary group-hover:bg-primary group-hover:text-primary-foreground"
                  )}
                  aria-hidden="true"
                >
                  <ArrowUpRight className="size-4" />
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
