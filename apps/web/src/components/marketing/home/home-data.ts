import "server-only";
import { cache } from "react";
import { getServerTrpc } from "@/lib/trpc/server";
import { getFeaturedPackages } from "@/modules/umrah/queries";
import { getVisaTypes } from "@/modules/visa/queries";

/**
 * Per-request loaders for the home page. The search console, the Umrah
 * spotlight and the visa band read the same catalogs, so each read runs once
 * per render. A failed read resolves to null (or an empty list) so one
 * unavailable catalog never takes the whole page down.
 */
export const loadFeaturedUmrah = cache(async () =>
  getFeaturedPackages(4).catch((error: unknown) => {
    console.error("Home Umrah catalog unavailable", error instanceof Error ? error.name : "unknown_error");
    return null;
  })
);

export const loadVisaCatalog = cache(async () =>
  getVisaTypes().catch((error: unknown) => {
    console.error("Home visa catalog unavailable", error instanceof Error ? error.name : "unknown_error");
    return null;
  })
);

export const loadAirports = cache(async () => {
  const trpc = await getServerTrpc();
  return trpc.flights.airports.query().catch(() => []);
});

/** Seats still on sale for a package's next departure, or null when none is scheduled. */
export function seatsLeft(next: { total_seats: number; booked_seats: number; offline_seats: number } | null) {
  return next ? Math.max(0, next.total_seats - next.booked_seats - next.offline_seats) : null;
}

/** Whole-unit money for display headlines ("USD 1,250"). */
export function wholeMoney(amount: number | string, currency: string) {
  return `${currency} ${Number(amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}
