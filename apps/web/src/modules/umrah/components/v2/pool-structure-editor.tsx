import { HOTEL_MEAL_PLAN_LABELS, TRANSFER_KIND_LABELS } from "@sts/shared-types";
import { getServerTrpc } from "@/lib/trpc/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { umrahImageUrl } from "@/modules/umrah/images";
import {
  AmendmentActions,
  AmendmentDialog,
  AudienceForm,
  DeleteRowButton,
  FlightDialog,
  HotelDetailsDialog,
  MediaUploader,
  PublishButton,
  RemoveMediaButton,
  TransferDialog,
} from "./pool-structure-forms";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const hhmm = (v: unknown) => (typeof v === "string" ? v.slice(0, 5) : "");
const eat = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Mogadishu", dateStyle: "medium", timeStyle: "short" });

function Photos({ packageId, media }: { packageId: string; media: Row[] }) {
  if (!media.length) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {media.map((m) => {
        const url = umrahImageUrl(m.storage_path);
        return (
          <li key={m.id} className="relative">
            {url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt={m.alt_text} className="size-20 rounded-lg border object-cover" />
            ) : null}
            <div className="absolute top-0.5 right-0.5 rounded-md bg-card/90">
              <RemoveMediaButton packageId={packageId} mediaId={m.id} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Structured travel plan, audience, publication and amendments for v2 pools. */
export async function PoolStructureEditor({ packageId, agencies }: { packageId: string; currency: string; agencies: { id: string; name: string }[] }) {
  const trpc = await getServerTrpc({ timeoutMs: 15000 });
  const data = await trpc.umrah.admin.pools.structure.query({ packageId }).catch(() => null);
  if (!data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Travel plan</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-destructive">The travel plan could not be loaded.</CardContent>
      </Card>
    );
  }
  const versioned = (data.departures as Row[]).filter((d) => d.offer_model === "versioned");
  const mediaFor = (key: "hotel_id" | "transfer_id", id: string) => (data.media as Row[]).filter((m) => m[key] === id);

  return (
    <div className="space-y-6">
      <Card id="flights" className="scroll-mt-24">
        <CardHeader>
          <CardTitle className="text-base">Flights</CardTitle>
          <CardAction>
            <FlightDialog packageId={packageId} />
          </CardAction>
        </CardHeader>
        <CardContent>
          {data.flights.length === 0 ? (
            <p className="text-sm text-muted-foreground">No flights</p>
          ) : (
            <ul className="divide-y">
              {(data.flights as Row[]).map((f) => (
                <li key={f.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                  <div className="min-w-0 space-y-0.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2 font-medium">
                      <Badge variant="neutral" className="capitalize">
                        {f.direction} {f.leg_no}
                      </Badge>
                      {f.origin_iata} → {f.destination_iata}
                      {f.schedule_pending ? <Badge variant="warning">Schedule pending</Badge> : null}
                    </div>
                    <div className="text-muted-foreground tabular-nums">
                      {[
                        [f.airline, f.flight_number].filter(Boolean).join(" "),
                        f.depart_local_time ? `${hhmm(f.depart_local_time)} ${f.origin_tz}` : null,
                        f.arrive_local_time ? `${hhmm(f.arrive_local_time)} ${f.destination_tz}` : null,
                        f.cabin_class?.replace(/_/g, " "),
                        f.baggage_note,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <FlightDialog packageId={packageId} row={f} />
                    <DeleteRowButton kind="flight" packageId={packageId} rowId={f.id} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card id="stays" className="scroll-mt-24">
        <CardHeader>
          <CardTitle className="text-base">Hotel stays</CardTitle>
        </CardHeader>
        <CardContent>
          {data.hotels.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hotels</p>
          ) : (
            <ul className="divide-y">
              {(data.hotels as Row[]).map((h) => (
                <li key={h.id} className="space-y-3 py-4 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        <Badge variant="neutral" className="capitalize">
                          {h.city}
                        </Badge>
                        {h.name}
                        {h.property_basis === "equivalent" ? <Badge variant="info">Or equivalent</Badge> : null}
                      </div>
                      <div className="text-muted-foreground">
                        {[
                          h.address,
                          h.stay_start_day && h.nights ? `Day ${h.stay_start_day}, ${h.nights} nights` : null,
                          h.room_description,
                          h.meal_plan ? HOTEL_MEAL_PLAN_LABELS[h.meal_plan as keyof typeof HOTEL_MEAL_PLAN_LABELS] : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Stay details missing"}
                      </div>
                    </div>
                    <HotelDetailsDialog packageId={packageId} row={h} />
                  </div>
                  <Photos packageId={packageId} media={mediaFor("hotel_id", h.id)} />
                  <MediaUploader packageId={packageId} subject="hotel" subjectId={h.id} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card id="transfers" className="scroll-mt-24">
        <CardHeader>
          <CardTitle className="text-base">Transfers</CardTitle>
          <CardAction>
            <TransferDialog packageId={packageId} />
          </CardAction>
        </CardHeader>
        <CardContent>
          {data.transfers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No transfers</p>
          ) : (
            <ul className="divide-y">
              {(data.transfers as Row[]).map((t) => (
                <li key={t.id} className="space-y-3 py-4 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        <Badge variant="neutral">{TRANSFER_KIND_LABELS[t.kind as keyof typeof TRANSFER_KIND_LABELS]}</Badge>
                        {t.from_location} → {t.to_location}
                        {t.operator_pending ? <Badge variant="warning">Operator pending</Badge> : null}
                      </div>
                      <div className="text-muted-foreground tabular-nums">
                        {[
                          t.day_number ? `Day ${t.day_number}` : null,
                          t.local_time ? `${hhmm(t.local_time)} ${t.timezone}` : null,
                          `${t.vehicle_count} × ${t.vehicle_type}, ${t.seat_capacity} seats`,
                          t.operator_name,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <TransferDialog packageId={packageId} row={t} />
                      <DeleteRowButton kind="transfer" packageId={packageId} rowId={t.id} />
                    </div>
                  </div>
                  <Photos packageId={packageId} media={mediaFor("transfer_id", t.id)} />
                  <MediaUploader packageId={packageId} subject="vehicle" subjectId={t.id} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {versioned.map((d) => {
        const blockers = (data.blockers as Record<string, { field: string; message: string }[]>)[d.id] ?? [];
        const versions = data.versions.filter((v) => v.departure_id === d.id);
        const amendments = (data.amendments as Row[]).filter((a) => a.departure_id === d.id);
        const agencyIds = ((d.umrah_departure_agencies ?? []) as Row[]).map((a) => a.agency_id as string);
        const published = !!d.version_id;
        return (
          <Card key={d.id} id={`publish-${d.id}`} className="scroll-mt-24">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-base tabular-nums">
                {d.departure_date} — {d.return_date}
                <Badge variant={published ? "success" : "neutral"}>{published ? `Version ${versions[0]?.version_no ?? 1}` : "Not published"}</Badge>
                <Badge variant="info">{d.audience === "public" ? "Public" : "Selected agencies"}</Badge>
              </CardTitle>
              {published && d.booking_mode === "request_then_pay" && amendments.length === 0 ? (
                <CardAction>
                  <AmendmentDialog packageId={packageId} departureId={d.id} departureDate={d.departure_date} />
                </CardAction>
              ) : null}
            </CardHeader>
            <CardContent className="space-y-5">
              <AudienceForm
                packageId={packageId}
                agencies={agencies}
                locked={published && d.formation_status !== "forming"}
                departure={{ id: d.id, audience: d.audience, direct_enrollment: d.direct_enrollment, agency_enrollment: d.agency_enrollment, revision: d.revision, agencyIds }}
              />
              {!published && d.booking_mode === "request_then_pay" ? (
                <div className="space-y-3 border-t pt-4">
                  {blockers.length ? (
                    <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
                      {blockers.map((b, i) => (
                        <li key={i}>{b.message}</li>
                      ))}
                    </ul>
                  ) : null}
                  <PublishButton packageId={packageId} departureId={d.id} revision={d.revision} />
                </div>
              ) : null}
              {amendments.map((a) => (
                <div key={a.id} className="space-y-2 rounded-xl border p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    <Badge variant="warning">Change proposed</Badge>
                    {a.new_schedule?.departureDate ? `New date ${a.new_schedule.departureDate}` : null}
                  </div>
                  <div className="whitespace-pre-wrap">{a.reason}</div>
                  <div className="text-muted-foreground">Reply by {eat(a.acceptance_deadline)} EAT</div>
                  <AmendmentActions packageId={packageId} amendmentId={a.id} />
                </div>
              ))}
              {versions.length ? (
                <ul className="divide-y border-t pt-2 text-sm">
                  {versions.map((v) => (
                    <li key={v.id} className="flex justify-between gap-3 py-2 tabular-nums">
                      <span>
                        Version {v.version_no} · {v.source.replace(/_/g, " ")}
                      </span>
                      <time dateTime={v.published_at} className="text-muted-foreground">
                        {eat(v.published_at)}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : null}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
