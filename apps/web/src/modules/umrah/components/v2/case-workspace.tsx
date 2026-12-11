import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CircleCheck } from "lucide-react";
import { CASE_STATUS_LABELS, umrahCaseEventText, EVIDENCE_DOC_LABELS, ITEM_KIND_LABELS, ITEM_STATUS_LABELS, type CaseStatus, type EvidenceDocType } from "@sts/shared-types";
import { getServerTrpc, TRPCClientError } from "@/lib/trpc/server";
import { dateSpan, money, shortDate } from "@/lib/money";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AcceptCaseButton,
  AssignForm,
  DeleteItemButton,
  EvidenceDialog,
  ExceptionForm,
  ItemDialog,
  OpenDocumentButton,
  PayableDialog,
  RemoveEvidenceButton,
  ReviewForm,
  SubmitCaseForm,
  WithdrawPayableButton,
  type CaseItem,
} from "./case-forms";

export type CaseScope = "admin" | "setter" | "agency";

const STATUS_VARIANT: Record<string, "success" | "warning" | "neutral" | "info" | "destructive"> = {
  unassigned: "warning",
  assigned: "info",
  queued: "info",
  in_progress: "info",
  submitted_for_review: "warning",
  changes_requested: "destructive",
  approved: "success",
  blocked: "destructive",
  cancelled: "neutral",
};
const ITEM_VARIANT: Record<string, "success" | "warning" | "neutral" | "info" | "destructive"> = {
  pending: "neutral",
  arranging: "info",
  reserved: "info",
  confirmed: "success",
  failed: "destructive",
  unknown: "warning",
  cancelled: "neutral",
};

const eat = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Mogadishu", dateStyle: "medium", timeStyle: "short" }) + " EAT" : "—";
const zoned = (iso: string | null, tz: string | null) =>
  iso ? `${new Date(iso).toLocaleString("en-GB", { timeZone: tz || "Asia/Riyadh", dateStyle: "medium", timeStyle: "short" })}${tz ? ` (${tz})` : ""}` : null;

export function caseStatusBadge(status: string) {
  return <Badge variant={STATUS_VARIANT[status] ?? "neutral"}>{CASE_STATUS_LABELS[status as CaseStatus] ?? status}</Badge>;
}

async function loadCase(scope: CaseScope, caseId: string) {
  const trpc = await getServerTrpc({ timeoutMs: 15000 });
  try {
    if (scope === "admin") return await trpc.umrah.admin.fulfillment.get.query({ caseId });
    if (scope === "setter") return await trpc.umrah.setter.case.query({ caseId });
    return await trpc.umrah.agentFulfillment.get.query({ caseId });
  } catch (error) {
    if (error instanceof TRPCClientError && (error.data?.code === "NOT_FOUND" || error.data?.code === "FORBIDDEN")) notFound();
    throw error;
  }
}

/** One booking's fulfillment: offer, services, evidence, readiness, review. */
export async function CaseWorkspace({ scope, caseId, backHref, setters = [] }: { scope: CaseScope; caseId: string; backHref: string; setters?: { profileId: string; name: string; openCases: number }[] }) {
  const data = await loadCase(scope, caseId);
  const c = data.case;
  const status = c.status as string;
  const locked = ["approved", "cancelled", "submitted_for_review"].includes(status);
  const needsAccept = scope === "setter" && data.permissions.isSetter && !data.assignment?.accepted_at;
  const editable = data.permissions.canWork && !locked && !needsAccept;
  const canSubmit = editable && ["in_progress", "changes_requested", "queued", "assigned"].includes(status);
  const canReview = data.permissions.canApprove && status === "submitted_for_review" && scope !== "setter";
  const pilgrims = data.pilgrims.map((p) => ({ id: p.id as string, full_name: p.full_name as string }));
  const items = data.items as unknown as (CaseItem & { documents: Record<string, unknown>[] })[];
  const currency = data.offer?.snapshot.package.currency ?? "USD";
  const invoices = items.flatMap((i) => i.documents.filter((d) => d.doc_type === "supplier_invoice").map((d) => ({ id: d.id as string, title: d.title as string })));
  const pkg = data.booking.package;
  const dep = data.booking.departure;
  const caseRevision = c.revision as number;

  return (
    <div className="space-y-6">
      <PageHeader title={data.reference ?? pkg?.name ?? "Booking"} back={{ href: backHref, label: "Fulfillment" }} />

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            {pkg?.name}
            {caseStatusBadge(status)}
            {c.exception_open ? <Badge variant="destructive">Issue open</Badge> : null}
            <Badge variant="info">{c.owner_type === "agency" ? (c.agency?.name ?? "Agency") : "STS"}</Badge>
          </CardTitle>
          {scope === "admin" && c.owner_type === "sts" && !["approved", "cancelled"].includes(status) ? (
            <CardAction>
              <AssignForm caseIds={[c.id as string]} setters={setters} compact />
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-5">
          <dl className="grid gap-4 text-sm sm:grid-cols-4">
            {[
              ["Travel dates", dep ? dateSpan(dep.departure_date, dep.return_date) : "—"],
              ["Pilgrims", String(data.booking.num_pilgrims)],
              ["Room sharing", data.booking.room_sharing ? `${data.booking.room_sharing} per room` : "—"],
              ["Setter", data.assignment?.setter?.full_name ?? data.assignment?.setter?.email ?? (c.owner_type === "agency" ? "Agency team" : "Unassigned")],
              ["Due", eat(c.due_at as string | null)],
              ["Offer", data.offer ? `Version ${data.offer.versionNo}` : "—"],
              ...(scope === "admin" && data.order ? [["Order", `${data.order.order_number} · ${money(data.order.total, data.order.currency)}`]] : []),
              ...(scope === "admin" && data.customer ? [["Customer", [data.customer.full_name, data.customer.email, data.customer.phone].filter(Boolean).join(" · ")]] : []),
            ].map(([k, val]) => (
              <div key={k}>
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="mt-0.5 font-medium">{val}</dd>
              </div>
            ))}
          </dl>
          {data.booking.special_requests ? <div className="rounded-lg bg-muted p-3 text-sm whitespace-pre-wrap">{data.booking.special_requests as string}</div> : null}
          {status === "changes_requested" && c.review_note ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm whitespace-pre-wrap">{c.review_note as string}</div>
          ) : null}
          {c.exception_open && c.blocker_summary ? (
            <div className="flex gap-2 rounded-lg border border-brand-gold/40 bg-brand-gold/10 p-3 text-sm">
              <AlertTriangle className="size-4 shrink-0" />
              {c.blocker_summary as string}
            </div>
          ) : null}
          <div className="flex flex-wrap items-start gap-3">
            {needsAccept ? <AcceptCaseButton caseId={c.id as string} revision={caseRevision} /> : null}
            {canSubmit ? <SubmitCaseForm caseId={c.id as string} revision={caseRevision} /> : null}
            {data.permissions.canWork && !["approved", "cancelled"].includes(status) ? <ExceptionForm caseId={c.id as string} open={!!c.exception_open} /> : null}
            {scope === "admin" && order(data) ? (
              <Link href={`/admin/orders/${order(data)}`} className="text-sm text-primary underline-offset-4 hover:underline">
                View order
              </Link>
            ) : null}
          </div>
          {canReview ? <ReviewForm caseId={c.id as string} revision={caseRevision} scope={scope === "admin" ? "admin" : "agency"} /> : null}
        </CardContent>
      </Card>

      {status === "approved" || status === "cancelled" ? null : (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Readiness</CardTitle>
        </CardHeader>
        <CardContent>
          {data.readiness.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-primary">
              <CircleCheck className="size-4" />
              Ready for review
            </p>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {data.readiness.map((b, i) => (
                <li key={i}>{b.message}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Services</CardTitle>
          {editable ? (
            <CardAction>
              <ItemDialog caseId={c.id as string} caseRevision={caseRevision} pilgrims={pilgrims} />
            </CardAction>
          ) : null}
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {items.map((item) => {
              const payables = data.payables.filter((p) => p.item_id === item.id);
              const details = [
                item.carrier || item.flight_number ? [item.carrier, item.flight_number].filter(Boolean).join(" ") : null,
                item.origin && item.destination ? `${item.origin} → ${item.destination}` : null,
                zoned(item.starts_at, item.origin_tz),
                item.property_name,
                item.service_date && item.end_date ? dateSpan(item.service_date, item.end_date) : item.service_date && !item.starts_at ? shortDate(item.service_date) : null,
                item.vehicle_type ? `${item.vehicle_count ?? 1} × ${item.vehicle_type}` : null,
                item.supplier_name,
                item.confirmation_ref ? `Ref ${item.confirmation_ref}` : null,
                scope !== "agency" || data.permissions.canWork ? (item.cost_amount !== null && item.cost_currency ? money(item.cost_amount, item.cost_currency) : null) : null,
              ].filter(Boolean);
              return (
                <li key={item.id} className="space-y-3 py-4 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        {item.title}
                        <Badge variant={ITEM_VARIANT[item.status] ?? "neutral"}>{ITEM_STATUS_LABELS[item.status as keyof typeof ITEM_STATUS_LABELS] ?? item.status}</Badge>
                        {item.required ? null : <Badge variant="neutral">{ITEM_KIND_LABELS[item.kind]}</Badge>}
                      </div>
                      {details.length ? <div className="text-muted-foreground tabular-nums">{details.join(" · ")}</div> : null}
                      {item.coverage.length ? (
                        <div className="text-muted-foreground">
                          {item.coverage
                            .map((cv) => {
                              const name = pilgrims.find((p) => p.id === cv.pilgrimId)?.full_name ?? "Pilgrim";
                              const extra = cv.ticketNumber ?? cv.roomLabel;
                              return extra ? `${name} (${extra})` : name;
                            })
                            .join(", ")}
                        </div>
                      ) : null}
                      {item.notes ? <div className="whitespace-pre-wrap">{item.notes}</div> : null}
                    </div>
                    {editable ? (
                      <div className="flex shrink-0 gap-1">
                        <ItemDialog caseId={c.id as string} caseRevision={caseRevision} item={item} pilgrims={pilgrims} />
                        <EvidenceDialog itemId={item.id} pilgrims={pilgrims} />
                        <PayableDialog itemId={item.id} currency={item.cost_currency ?? currency} invoices={invoices} />
                        {item.required ? null : <DeleteItemButton caseId={c.id as string} caseRevision={caseRevision} itemId={item.id} />}
                      </div>
                    ) : null}
                  </div>
                  {item.documents.length ? (
                    <ul className="space-y-1 rounded-lg border p-2 text-sm">
                      {item.documents.map((d) => (
                        <li key={d.id as string} className="flex items-center justify-between gap-2">
                          <span className="min-w-0 truncate">
                            {d.title as string} · {EVIDENCE_DOC_LABELS[d.doc_type as EvidenceDocType] ?? String(d.doc_type)}
                            {d.visibility === "internal" ? " · Staff only" : d.released_at ? " · Released" : ""}
                          </span>
                          <span className="flex shrink-0">
                            <OpenDocumentButton documentId={d.id as string} label={d.title as string} />
                            {editable && !d.released_at ? <RemoveEvidenceButton documentId={d.id as string} /> : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {payables.length ? (
                    <ul className="space-y-1 text-sm">
                      {payables.map((p) => (
                        <li key={p.id as string} className="flex items-center justify-between gap-2">
                          <span>
                            {p.payee_name as string} · {money(p.amount, p.currency as string)} · {String(p.status)}
                          </span>
                          {editable && p.status === "submitted" ? <WithdrawPayableButton payableId={p.id as string} /> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pilgrims</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {data.pilgrims.map((p) => {
                const docs = data.handedIn.filter((d) => d.pilgrim_id === p.id);
                return (
                  <li key={p.id as string} className="space-y-1 py-2">
                    <div className="font-medium">{p.full_name as string}</div>
                    <div className="text-muted-foreground">
                      {[p.nationality, p.passport_number ? `Passport ${p.passport_number}` : "No passport", p.passport_expiry ? `expires ${shortDate(p.passport_expiry)}` : null].filter(Boolean).join(" · ")}
                    </div>
                    {docs.map((d) => (
                      <div key={d.id as string} className="flex items-center gap-1 text-muted-foreground">
                        {(d.title as string) || String(d.doc_type)}
                        <OpenDocumentButton documentId={d.id as string} label={(d.title as string) || "document"} />
                      </div>
                    ))}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {data.events.map((e) => (
                <li key={e.id as string} className="flex justify-between gap-3">
                  <span>
                    {umrahCaseEventText(e.event_type as string, e.summary)}
                    {e.actor?.full_name ? <span className="text-muted-foreground"> · {e.actor.full_name}</span> : null}
                  </span>
                  <time dateTime={e.created_at as string} className="shrink-0 text-muted-foreground tabular-nums">
                    {eat(e.created_at as string)}
                  </time>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {data.offer ? <OfferSummary snapshot={data.offer.snapshot} /> : null}
    </div>
  );
}

function order(data: { order: { id: string } | null }) {
  return data.order?.id ?? null;
}

type Snapshot = NonNullable<Awaited<ReturnType<typeof loadCase>>["offer"]>["snapshot"];

/** The offer the traveller accepted. */
export function OfferSummary({ snapshot, title = "Accepted offer" }: { snapshot: Snapshot; title?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5 text-sm md:grid-cols-3">
        <section className="space-y-2">
          <h3 className="font-semibold">Flights</h3>
          {snapshot.flights.length === 0 ? <p className="text-muted-foreground">—</p> : null}
          {[...snapshot.flights].sort((a, b) => (a.direction === b.direction ? a.legNo - b.legNo : a.direction === "outbound" ? -1 : 1)).map((f) => (
            <div key={f.id}>
              <div className="font-medium">
                {f.origin} → {f.destination} {f.airline ? `· ${[f.airline, f.flightNumber].filter(Boolean).join(" ")}` : ""}
              </div>
              <div className="text-muted-foreground">{f.schedulePending ? "Schedule pending" : [zoned(f.departsAt, f.originTz), zoned(f.arrivesAt, f.destinationTz)].filter(Boolean).join(" → ")}</div>
            </div>
          ))}
        </section>
        <section className="space-y-2">
          <h3 className="font-semibold">Hotels</h3>
          {snapshot.hotels.map((h) => (
            <div key={h.id}>
              <div className="font-medium">
                {h.name}
                {h.basis === "equivalent" ? " or equivalent" : ""}
              </div>
              <div className="text-muted-foreground">{[h.checkIn && h.checkOut ? dateSpan(h.checkIn, h.checkOut) : null, h.roomDescription, h.mealPlan?.replace(/_/g, " ")].filter(Boolean).join(" · ")}</div>
            </div>
          ))}
        </section>
        <section className="space-y-2">
          <h3 className="font-semibold">Transfers</h3>
          {snapshot.transfers.length === 0 ? <p className="text-muted-foreground">—</p> : null}
          {snapshot.transfers.map((t) => (
            <div key={t.id}>
              <div className="font-medium">
                {t.from} → {t.to}
              </div>
              <div className="text-muted-foreground">{[t.date ? shortDate(t.date) : null, t.localTime?.slice(0, 5), `${t.vehicleCount} × ${t.vehicleType}`, t.operator].filter(Boolean).join(" · ")}</div>
            </div>
          ))}
        </section>
      </CardContent>
    </Card>
  );
}
