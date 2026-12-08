import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowRight, CalendarDays, Sparkles } from "lucide-react";
import { FlightSearchForm } from "@/modules/flights/components/flight-search-form";
import { HotelSearchFilters } from "@/app/(marketing)/hotels/hotel-search-filters";
import { VisaDestinationSearch } from "@/components/marketing/visa-destination-search";
import { destinationOptions } from "@/modules/visa/search";
import { SearchConsole } from "./search-console";
import { loadAirports, loadFeaturedUmrah, loadVisaCatalog, seatsLeft, wholeMoney } from "./home-data";

function UmrahPanel({ packages }: { packages: Awaited<ReturnType<typeof loadFeaturedUmrah>> }) {
  const upcoming = (packages ?? [])
    .filter((p) => p.nextDeparture)
    .sort((a, b) => a.nextDeparture!.departure_date.localeCompare(b.nextDeparture!.departure_date));
  const next = upcoming[0] ?? null;
  const seats = next ? seatsLeft(next.nextDeparture) : null;

  return (
    <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto]">
      {next ? (
        <Link
          href={`/umrah/${next.slug}`}
          className="group flex min-w-0 items-center gap-4 rounded-2xl border border-border bg-background p-3 pr-5 transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="grid w-16 shrink-0 place-items-center rounded-xl bg-pine py-2.5 text-center text-white">
            <span className="text-[0.6875rem] font-semibold tracking-[0.14em] text-gold-soft uppercase">
              {format(parseISO(next.nextDeparture!.departure_date), "MMM")}
            </span>
            <span className="font-editorial text-3xl leading-none">{format(parseISO(next.nextDeparture!.departure_date), "d")}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-muted-foreground">Next group departure</span>
            <span className="mt-0.5 block truncate font-heading text-base font-semibold group-hover:text-primary">{next.name}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {next.duration_days} days{seats !== null ? ` · ${seats === 0 ? "Sold out" : `${seats} seat${seats === 1 ? "" : "s"} left`}` : ""}
            </span>
          </span>
          <span className="hidden shrink-0 text-right sm:block">
            <span className="block text-xs text-muted-foreground">From</span>
            <span className="font-heading text-lg font-bold tabular-nums">{wholeMoney(next.base_price, next.currency)}</span>
          </span>
        </Link>
      ) : (
        <Link
          href="/umrah/group"
          className="group flex items-center gap-4 rounded-2xl border border-border bg-background p-4 transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-pine text-gold-soft">
            <CalendarDays className="size-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-heading text-base font-semibold group-hover:text-primary">Group Umrah</span>
            <span className="block text-xs text-muted-foreground">Scheduled departures at one price per pilgrim</span>
          </span>
        </Link>
      )}

      <Link
        href="/umrah/private"
        className="group flex items-center gap-4 rounded-2xl border border-border bg-background p-4 transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-heading text-base font-semibold group-hover:text-primary">Private Umrah</span>
          <span className="block text-xs text-muted-foreground">Your dates, hotels and party</span>
        </span>
      </Link>

      <Link
        href="/umrah"
        className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-brand-accent px-7 font-heading text-base font-bold text-brand-accent-foreground shadow-md shadow-brand-accent/30 transition-colors hover:bg-brand-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Explore Umrah
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

/** Loads the catalogs the console needs, then hands the four forms to the client tabs. */
export async function HomeSearchConsole() {
  const [airports, visas, umrah] = await Promise.all([loadAirports(), loadVisaCatalog(), loadFeaturedUmrah()]);

  return (
    <SearchConsole
      panels={{
        flights: <FlightSearchForm airports={airports} defaults={{}} action="/flights" />,
        hotels: <HotelSearchFilters initial={{ city: "", checkIn: "", checkOut: "", guests: "", occ: "" }} />,
        visa: (
          <div className="p-4 sm:p-6">
            <VisaDestinationSearch destinations={destinationOptions(visas ?? [])} />
          </div>
        ),
        umrah: <UmrahPanel packages={umrah} />,
      }}
    />
  );
}
