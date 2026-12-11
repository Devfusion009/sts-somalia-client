import { BedDouble, Bus, Plane } from "lucide-react";
import { HOTEL_MEAL_PLAN_LABELS, TRANSFER_KIND_LABELS, type OfferSnapshot } from "@sts/shared-types";
import { umrahImageUrl } from "@/modules/umrah/images";

const when = (iso: string | null, tz: string) =>
  iso ? new Date(iso).toLocaleString("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;
const day = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }) : null);

function PhotoStrip({ photos }: { photos: { path: string; alt: string }[] }) {
  if (!photos.length) return null;
  return (
    <div className="mt-3 flex gap-2 overflow-x-auto">
      {photos.slice(0, 6).map((p) => {
        const url = umrahImageUrl(p.path);
        // eslint-disable-next-line @next/next/no-img-element
        return url ? <img key={p.path} src={url} alt={p.alt} loading="lazy" className="h-20 w-28 shrink-0 rounded-lg object-cover" /> : null;
      })}
    </div>
  );
}

/** The published plan for one departure: flights in local time, dated stays, transfers. */
export function PublicTravelPlan({ snapshot }: { snapshot: OfferSnapshot }) {
  const flights = [...snapshot.flights].sort((a, b) => (a.direction === b.direction ? a.legNo - b.legNo : a.direction === "outbound" ? -1 : 1));
  return (
    <div className="space-y-6">
      {flights.length ? (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Plane className="size-4 text-primary" aria-hidden />
            Flights
          </h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {flights.map((f) => (
              <li key={f.id} className="rounded-xl border bg-card p-4 text-sm">
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span>
                    {f.origin} → {f.destination}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground capitalize">{f.direction}</span>
                </div>
                {f.schedulePending ? (
                  <div className="mt-1 text-muted-foreground">Schedule to be confirmed</div>
                ) : (
                  <dl className="mt-2 grid grid-cols-2 gap-2 tabular-nums">
                    <div>
                      <dt className="text-xs text-muted-foreground">Departs</dt>
                      <dd>{when(f.departsAt, f.originTz)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Arrives</dt>
                      <dd>{when(f.arrivesAt, f.destinationTz)}</dd>
                    </div>
                  </dl>
                )}
                <div className="mt-2 text-muted-foreground">{[[f.airline, f.flightNumber].filter(Boolean).join(" "), f.cabin.replace(/_/g, " "), f.baggage].filter(Boolean).join(" · ")}</div>
                {f.substitution ? <div className="mt-1 text-xs text-muted-foreground">{f.substitution}</div> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {snapshot.hotels.length ? (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <BedDouble className="size-4 text-primary" aria-hidden />
            Hotels
          </h3>
          <ul className="space-y-3">
            {snapshot.hotels.map((h) => (
              <li key={h.id} className="rounded-xl border bg-card p-4 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">
                    {h.name}
                    {h.basis === "equivalent" ? <span className="font-normal text-muted-foreground"> or equivalent</span> : null}
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {day(h.checkIn)} — {day(h.checkOut)}
                  </span>
                </div>
                <div className="mt-1 text-muted-foreground">
                  {[h.address, h.roomDescription, h.mealPlan ? HOTEL_MEAL_PLAN_LABELS[h.mealPlan as keyof typeof HOTEL_MEAL_PLAN_LABELS] : null, h.checkInTime ? `Check-in ${h.checkInTime.slice(0, 5)}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                {h.amenities.length ? <div className="mt-1 text-xs text-muted-foreground">{h.amenities.join(" · ")}</div> : null}
                <PhotoStrip photos={h.photos} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {snapshot.transfers.length ? (
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Bus className="size-4 text-primary" aria-hidden />
            Transfers
          </h3>
          <ul className="divide-y rounded-xl border bg-card text-sm">
            {snapshot.transfers.map((t) => (
              <li key={t.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-semibold">
                      {t.from} → {t.to}
                    </div>
                    <div className="text-muted-foreground">
                      {[
                        TRANSFER_KIND_LABELS[t.kind],
                        `${t.vehicleCount} × ${t.vehicleType}`,
                        `${t.seatCapacity} seats`,
                        t.luggageCapacity ? `${t.luggageCapacity} bags` : null,
                        t.airConditioned ? "Air-conditioned" : null,
                        t.accessible ? "Accessible" : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    {t.operator ? <div className="mt-1 text-xs text-muted-foreground">{t.operator}</div> : null}
                  </div>
                  <div className="text-muted-foreground tabular-nums">{[day(t.date), t.localTime?.slice(0, 5)].filter(Boolean).join(" ")}</div>
                </div>
                <PhotoStrip photos={t.photos} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
