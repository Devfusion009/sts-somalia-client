import { bookableDepartures, umrahDepartureStateLabel, packageCardSchema, packageDetailSchema, type PackageCard, type PackageDetail } from "@sts/shared-types";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.length > 0) : [];
}

/** Package row (with departures and hotels) → card DTO; next departure is the soonest still on sale. */
export function toPackageCard(pkg: Row, today: string): PackageCard {
  const upcoming = bookableDepartures((pkg.umrah_package_departures ?? []) as Array<Row & { departure_date: string }>, today);
  const available = upcoming.filter((d) => Number(d.total_seats) - Number(d.booked_seats) - Number(d.offline_seats ?? 0) > 0);
  return packageCardSchema.parse({
    id: pkg.id,
    package_type: pkg.package_type,
    slug: pkg.slug,
    name: pkg.name,
    tagline: pkg.tagline,
    tier: pkg.tier,
    isFeatured: pkg.is_featured,
    originIata: pkg.origin_iata,
    destinationIata: pkg.destination_iata,
    duration_days: pkg.duration_days,
    base_price: pkg.base_price,
    originalPrice: pkg.original_price,
    currency: pkg.currency,
    includes: stringList(pkg.includes),
    images: stringList(pkg.images),
    hotels: pkg.umrah_package_hotels ?? [],
    nextDeparture: nextDeparture(pkg, upcoming, available, today),
  });
}

/**
 * Soonest departure on sale; otherwise a request pool that is full or in its
 * payment phase, so a formed group stays visible (not joinable).
 */
function nextDeparture(pkg: Row, upcoming: Row[], available: Row[], today: string) {
  const open = (pkg.package_type === "private" ? upcoming : available)[0];
  if (open) return { ...open, joinable: true, stateLabel: null };
  const formed = ((pkg.umrah_package_departures ?? []) as Row[])
    .filter((d) => d.booking_mode === "request_then_pay" && d.departure_date > today && umrahDepartureStateLabel(d.formation_status) !== null)
    .sort((a, b) => String(a.departure_date).localeCompare(String(b.departure_date)))[0];
  return formed ? { ...formed, joinable: false, stateLabel: umrahDepartureStateLabel(formed.formation_status) } : null;
}

export function toPackageDetail(row: Row): PackageDetail {
  return packageDetailSchema.parse(row);
}
