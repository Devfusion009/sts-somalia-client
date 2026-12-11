"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import {
  FLIGHT_CABINS,
  HOTEL_MEAL_PLANS,
  HOTEL_MEAL_PLAN_LABELS,
  TRANSFER_KINDS,
  TRANSFER_KIND_LABELS,
  UMRAH_TIMEZONES,
  VEHICLE_TYPES,
} from "@sts/shared-types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
import { NATIVE_SELECT_CLASS } from "@/components/ui/native-select";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import {
  amendmentDecision,
  deleteFlightPlan,
  deleteTransfer,
  packageMediaUpload,
  proposeAmendment,
  publishDeparture,
  removePackageMedia,
  saveFlightPlan,
  saveHotelDetails,
  saveTransfer,
  setDepartureAudience,
  type MediaUploadState,
} from "@/modules/umrah/v2-admin-actions";
import { ActionButton, ActionDialog, ActionResult, Hidden } from "./action-forms";

type Row = Record<string, unknown>;
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const hhmm = (v: unknown) => s(v).slice(0, 5);

function Select({ name, options, defaultValue, labels }: { name: string; options: readonly string[]; defaultValue?: string; labels?: Record<string, string> }) {
  return (
    <select name={name} defaultValue={defaultValue} className={NATIVE_SELECT_CLASS}>
      {options.map((o) => (
        <option key={o} value={o}>
          {labels?.[o] ?? o.replace(/_/g, " ")}
        </option>
      ))}
    </select>
  );
}

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-primary" />
      {label}
    </label>
  );
}

function F({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <Field className={wide ? "sm:col-span-2" : undefined}>
      <FieldLabel>{label}</FieldLabel>
      {children}
    </Field>
  );
}

// ---------------------------------------------------------------------------
// Flights
// ---------------------------------------------------------------------------

export function FlightDialog({ packageId, row }: { packageId: string; row?: Row }) {
  return (
    <ActionDialog
      title={row ? "Edit flight" : "Add flight"}
      action={saveFlightPlan}
      triggerLabel={row ? "Edit flight" : "Add flight"}
      triggerIcon={row ? <Pencil /> : <Plus />}
      iconOnly={!!row}
      triggerVariant={row ? "ghost" : "outline"}
      wide
    >
      <Hidden values={{ packageId, planId: row ? s(row.id) : undefined }} />
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Direction">
          <Select name="direction" options={["outbound", "return"]} defaultValue={s(row?.direction) || "outbound"} />
        </F>
        <F label="Leg">
          <Input name="legNo" type="number" min={1} max={6} defaultValue={s(row?.leg_no) || "1"} required />
        </F>
        <F label="From (IATA)">
          <Input name="originIata" maxLength={3} defaultValue={s(row?.origin_iata)} required className="uppercase" />
        </F>
        <F label="To (IATA)">
          <Input name="destinationIata" maxLength={3} defaultValue={s(row?.destination_iata)} required className="uppercase" />
        </F>
        <F label="Departure time zone">
          <Select name="originTz" options={UMRAH_TIMEZONES} defaultValue={s(row?.origin_tz) || "Africa/Mogadishu"} />
        </F>
        <F label="Arrival time zone">
          <Select name="destinationTz" options={UMRAH_TIMEZONES} defaultValue={s(row?.destination_tz) || "Asia/Riyadh"} />
        </F>
        <F label="Departs (local)">
          <Input name="departLocalTime" type="time" defaultValue={hhmm(row?.depart_local_time)} />
        </F>
        <F label="Departure day offset">
          <Input name="departDayOffset" type="number" min={-2} max={3} defaultValue={s(row?.depart_day_offset) || "0"} />
        </F>
        <F label="Arrives (local)">
          <Input name="arriveLocalTime" type="time" defaultValue={hhmm(row?.arrive_local_time)} />
        </F>
        <F label="Arrival day offset">
          <Input name="arriveDayOffset" type="number" min={-2} max={4} defaultValue={s(row?.arrive_day_offset) || "0"} />
        </F>
        <F label="Airline">
          <Input name="airline" maxLength={80} defaultValue={s(row?.airline)} />
        </F>
        <F label="Flight number">
          <Input name="flightNumber" maxLength={20} defaultValue={s(row?.flight_number)} />
        </F>
        <F label="Cabin">
          <Select name="cabinClass" options={FLIGHT_CABINS} defaultValue={s(row?.cabin_class) || "economy"} />
        </F>
        <F label="Inclusion">
          <Select name="inclusion" options={["included", "optional"]} defaultValue={s(row?.inclusion) || "included"} />
        </F>
        <F label="Baggage" wide>
          <Input name="baggageNote" maxLength={200} defaultValue={s(row?.baggage_note)} />
        </F>
        <F label="Substitution terms" wide>
          <Textarea name="substitutionNote" maxLength={500} defaultValue={s(row?.substitution_note)} rows={2} />
        </F>
        <Check name="schedulePending" label="Schedule pending" defaultChecked={row ? row.schedule_pending === true : false} />
      </div>
    </ActionDialog>
  );
}

export function DeleteRowButton({ kind, packageId, rowId }: { kind: "flight" | "transfer"; packageId: string; rowId: string }) {
  return (
    <ActionButton
      action={kind === "flight" ? deleteFlightPlan : deleteTransfer}
      values={{ packageId, rowId }}
      label={kind === "flight" ? "Remove flight" : "Remove transfer"}
      icon={<Trash2 />}
      variant="ghost"
      size="icon-sm"
      confirm={kind === "flight" ? "Remove this flight?" : "Remove this transfer?"}
      destructive
    />
  );
}

// ---------------------------------------------------------------------------
// Transfers
// ---------------------------------------------------------------------------

export function TransferDialog({ packageId, row }: { packageId: string; row?: Row }) {
  return (
    <ActionDialog
      title={row ? "Edit transfer" : "Add transfer"}
      action={saveTransfer}
      triggerLabel={row ? "Edit transfer" : "Add transfer"}
      triggerIcon={row ? <Pencil /> : <Plus />}
      iconOnly={!!row}
      triggerVariant={row ? "ghost" : "outline"}
      wide
    >
      <Hidden values={{ packageId, transferId: row ? s(row.id) : undefined }} />
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Type">
          <Select name="kind" options={TRANSFER_KINDS} labels={TRANSFER_KIND_LABELS} defaultValue={s(row?.kind) || "arrival_pickup"} />
        </F>
        <F label="Trip day">
          <Input name="dayNumber" type="number" min={1} max={120} defaultValue={s(row?.day_number)} />
        </F>
        <F label="From">
          <Input name="fromLocation" maxLength={160} defaultValue={s(row?.from_location)} required />
        </F>
        <F label="To">
          <Input name="toLocation" maxLength={160} defaultValue={s(row?.to_location)} required />
        </F>
        <F label="Pickup time (local)">
          <Input name="localTime" type="time" defaultValue={hhmm(row?.local_time)} />
        </F>
        <F label="Time zone">
          <Select name="timezone" options={UMRAH_TIMEZONES} defaultValue={s(row?.timezone) || "Asia/Riyadh"} />
        </F>
        <F label="Operator">
          <Input name="operatorName" maxLength={120} defaultValue={s(row?.operator_name)} />
        </F>
        <F label="Vehicle">
          <Select name="vehicleType" options={VEHICLE_TYPES} defaultValue={s(row?.vehicle_type) || "coach"} />
        </F>
        <F label="Vehicles">
          <Input name="vehicleCount" type="number" min={1} max={50} defaultValue={s(row?.vehicle_count) || "1"} required />
        </F>
        <F label="Seats per vehicle">
          <Input name="seatCapacity" type="number" min={1} max={120} defaultValue={s(row?.seat_capacity) || "45"} required />
        </F>
        <F label="Luggage pieces">
          <Input name="luggageCapacity" type="number" min={0} max={400} defaultValue={s(row?.luggage_capacity)} />
        </F>
        <F label="Inclusion">
          <Select name="inclusion" options={["included", "optional"]} defaultValue={s(row?.inclusion) || "included"} />
        </F>
        <F label="Order">
          <Input name="sortOrder" type="number" min={0} max={99} defaultValue={s(row?.sort_order) || "0"} />
        </F>
        <F label="Notes" wide>
          <Textarea name="notes" maxLength={500} rows={2} defaultValue={s(row?.notes)} />
        </F>
        <div className="flex flex-wrap gap-4 sm:col-span-2">
          <Check name="operatorPending" label="Operator pending" defaultChecked={row ? row.operator_pending === true : false} />
          <Check name="airConditioned" label="Air-conditioned" defaultChecked={row ? row.air_conditioned === true : true} />
          <Check name="accessible" label="Wheelchair accessible" defaultChecked={row ? row.accessible === true : false} />
        </div>
      </div>
    </ActionDialog>
  );
}

// ---------------------------------------------------------------------------
// Hotels
// ---------------------------------------------------------------------------

export function HotelDetailsDialog({ packageId, row }: { packageId: string; row: Row }) {
  return (
    <ActionDialog title={`${s(row.name)} details`} action={saveHotelDetails} triggerLabel="Edit stay details" triggerIcon={<Pencil />} iconOnly triggerVariant="ghost" wide>
      <Hidden values={{ packageId, hotelRowId: s(row.id) }} />
      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Address" wide>
          <Input name="address" maxLength={300} defaultValue={s(row.address)} required />
        </F>
        <F label="First night (trip day)">
          <Input name="stayStartDay" type="number" min={1} max={120} defaultValue={s(row.stay_start_day) || "1"} required />
        </F>
        <F label="Nights">
          <Input name="nights" type="number" min={1} max={120} defaultValue={s(row.nights)} required />
        </F>
        <F label="Room" wide>
          <Input name="roomDescription" maxLength={500} defaultValue={s(row.room_description)} required />
        </F>
        <F label="Meals">
          <Select name="mealPlan" options={HOTEL_MEAL_PLANS} labels={HOTEL_MEAL_PLAN_LABELS} defaultValue={s(row.meal_plan) || "breakfast"} />
        </F>
        <F label="Property">
          <Select name="propertyBasis" options={["named", "equivalent"]} labels={{ named: "Named hotel", equivalent: "Or equivalent" }} defaultValue={s(row.property_basis) || "named"} />
        </F>
        <F label="Check-in">
          <Input name="checkInTime" type="time" defaultValue={hhmm(row.check_in_time)} />
        </F>
        <F label="Check-out">
          <Input name="checkOutTime" type="time" defaultValue={hhmm(row.check_out_time)} />
        </F>
        <F label="Amenities (comma separated)" wide>
          <Input name="amenities" defaultValue={Array.isArray(row.amenities) ? (row.amenities as string[]).join(", ") : ""} />
        </F>
        <F label="Accessibility" wide>
          <Textarea name="accessibilityInfo" maxLength={500} rows={2} defaultValue={s(row.accessibility_info)} />
        </F>
      </div>
    </ActionDialog>
  );
}

// ---------------------------------------------------------------------------
// Photos (hotel and vehicle)
// ---------------------------------------------------------------------------


/** Signs, uploads the file straight to storage, then records it with alt text. */
export function MediaUploader({ packageId, subject, subjectId }: { packageId: string; subject: "hotel" | "vehicle"; subjectId: string }) {
  const [state, setState] = useState<MediaUploadState>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const altRef = useRef<HTMLInputElement>(null);

  async function upload() {
    const file = fileRef.current?.files?.[0];
    const altText = altRef.current?.value.trim() ?? "";
    if (!file) return setState({ error: "Choose a photo." });
    if (altText.length < 2) return setState({ error: "Describe the photo." });
    setBusy(true);
    const base = new FormData();
    base.set("packageId", packageId);
    base.set("subject", subject);
    base.set("subjectId", subjectId);
    const sign = new FormData();
    base.forEach((v, k) => sign.set(k, v));
    sign.set("phase", "sign");
    sign.set("name", file.name);
    sign.set("type", file.type);
    sign.set("size", String(file.size));
    const signed = await packageMediaUpload(null, sign);
    if (signed?.error || !signed?.upload) {
      setBusy(false);
      return setState(signed ?? { error: "The photo could not be uploaded." });
    }
    const url = new URL(signed.upload.signedUrl);
    const target = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? url.origin).replace(/\/$/, "")}${url.pathname}${url.search}`;
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    const put = await fetch(target, { method: "PUT", body, headers: { "x-upsert": "false", ...(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } : {}) } }).catch(() => null);
    if (!put?.ok) {
      setBusy(false);
      return setState({ error: "The photo could not be uploaded." });
    }
    const commit = new FormData();
    base.forEach((v, k) => commit.set(k, v));
    commit.set("phase", "commit");
    commit.set("path", signed.upload.path);
    commit.set("altText", altText);
    const result = await packageMediaUpload(null, commit);
    setBusy(false);
    setState(result);
    if (!result?.error && fileRef.current && altRef.current) {
      fileRef.current.value = "";
      altRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <Input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Photo" className="max-w-56" />
        <Input ref={altRef} placeholder="Alt text" aria-label="Alt text" maxLength={200} className="max-w-56" />
        <Button type="button" size="sm" variant="outline" onClick={upload} disabled={busy} aria-label="Upload photo">
          <ImagePlus />
          {busy ? "Uploading…" : "Upload"}
        </Button>
      </div>
      <ActionResult state={state} />
    </div>
  );
}

export function RemoveMediaButton({ packageId, mediaId }: { packageId: string; mediaId: string }) {
  return (
    <ActionButton
      action={removePackageMedia}
      values={{ packageId, mediaId }}
      label="Remove photo"
      icon={<Trash2 />}
      variant="ghost"
      size="icon-sm"
      confirm="Remove this photo?"
      destructive
    />
  );
}

// ---------------------------------------------------------------------------
// Audience
// ---------------------------------------------------------------------------

export function AudienceForm({
  packageId,
  departure,
  agencies,
  locked,
}: {
  packageId: string;
  departure: { id: string; audience: string; direct_enrollment: boolean; agency_enrollment: string; revision: number; agencyIds: string[] };
  agencies: { id: string; name: string }[];
  locked: boolean;
}) {
  const [audience, setAudience] = useState(departure.audience);
  const [policy, setPolicy] = useState(departure.agency_enrollment);
  const [state, action, pending] = useActionState(setDepartureAudience, null);
  const [, startTransition] = useTransition();
  const showAgencies = audience === "selected_agencies" || policy === "selected";
  // Submitted without a form action: React's automatic reset would put the
  // controlled selects back to their initial options after every save.
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="space-y-4"
    >
      <Hidden values={{ packageId, departureId: departure.id, expectedRevision: departure.revision }} />
      <fieldset disabled={locked} className="grid gap-4 sm:grid-cols-2">
        <F label="Audience">
          <select name="audience" value={audience} onChange={(e) => setAudience(e.target.value)} className={NATIVE_SELECT_CLASS}>
            <option value="public">Public</option>
            <option value="selected_agencies">Selected agencies</option>
          </select>
        </F>
        {audience === "public" ? (
          <F label="Agency enrolment">
            <select name="agencyPolicy" value={policy} onChange={(e) => setPolicy(e.target.value)} className={NATIVE_SELECT_CLASS}>
              <option value="none">No agencies</option>
              <option value="all_eligible">All active agencies</option>
              <option value="selected">Selected agencies</option>
            </select>
          </F>
        ) : null}
        {audience === "public" ? <Check name="directEnrollment" label="Direct customers" defaultChecked={departure.direct_enrollment} /> : null}
        {showAgencies ? (
          <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border p-3 sm:col-span-2">
            {agencies.map((a) => (
              <label key={a.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="agencyIds" value={a.id} defaultChecked={departure.agencyIds.includes(a.id)} className="size-4 accent-primary" />
                {a.name}
              </label>
            ))}
          </div>
        ) : null}
      </fieldset>
      <ActionResult state={state} />
      {locked ? null : <SubmitButton size="sm" variant="outline" loading={pending}>Save audience</SubmitButton>}
    </form>
  );
}

export function PublishButton({ packageId, departureId, revision }: { packageId: string; departureId: string; revision: number }) {
  const [state, action] = useActionState(publishDeparture, null);
  return (
    <form action={action} className="space-y-2">
      <Hidden values={{ packageId, departureId, expectedRevision: revision }} />
      <SubmitButton size="sm">Publish pool</SubmitButton>
      <ActionResult state={state} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Amendments
// ---------------------------------------------------------------------------

export function AmendmentDialog({ packageId, departureId, departureDate }: { packageId: string; departureId: string; departureDate: string }) {
  return (
    <ActionDialog title="Propose a change" action={proposeAmendment} triggerLabel="Propose change" triggerIcon={<Pencil />} submitLabel="Send to travellers">
      <Hidden values={{ packageId, departureId }} />
      <F label="New departure date">
        <Input name="newDepartureDate" type="date" defaultValue={departureDate} />
      </F>
      <F label="Reply by (Mogadishu)">
        <Input name="acceptanceDeadline" type="datetime-local" required />
      </F>
      <F label="Reason">
        <Textarea name="reason" minLength={5} maxLength={2000} rows={3} required />
      </F>
    </ActionDialog>
  );
}

export function AmendmentActions({ packageId, amendmentId }: { packageId: string; amendmentId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton action={amendmentDecision} values={{ packageId, amendmentId, decision: "apply" }} label="Apply change" confirm="Apply this change to accepted bookings?" />
      <ActionButton action={amendmentDecision} values={{ packageId, amendmentId, decision: "withdraw" }} label="Withdraw" confirm="Withdraw this change?" destructive />
    </div>
  );
}
