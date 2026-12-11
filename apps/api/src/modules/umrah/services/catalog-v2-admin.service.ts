import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import {
  offerSnapshotSchema,
  publicationBlockerSchema,
  type DepartureAudienceInput,
  type FlightPlanInput,
  type HotelDetailsInput,
  type TransferInput,
} from "@sts/shared-types";
import { RlsSupabaseService } from "../../../infra/supabase/rls-supabase.service";
import { RedisService } from "../../../infra/redis/redis.service";
import { throwIfDbError } from "../../../common/errors/db-error";
import { throwIfUmrahRpcError } from "../umrah-errors";
import { IMAGES_BUCKET } from "../repositories/package.repository";

const flightRow = (d: FlightPlanInput) => ({
  package_id: d.packageId,
  direction: d.direction,
  leg_no: d.legNo,
  origin_iata: d.originIata,
  destination_iata: d.destinationIata,
  origin_tz: d.originTz,
  destination_tz: d.destinationTz,
  depart_day_offset: d.departDayOffset,
  depart_local_time: d.departLocalTime ?? null,
  arrive_day_offset: d.arriveDayOffset,
  arrive_local_time: d.arriveLocalTime ?? null,
  schedule_pending: d.schedulePending,
  airline: d.airline ?? null,
  flight_number: d.flightNumber ?? null,
  cabin_class: d.cabinClass,
  baggage_note: d.baggageNote ?? null,
  inclusion: d.inclusion,
  substitution_note: d.substitutionNote ?? null,
  updated_at: new Date().toISOString(),
});

const transferRow = (d: TransferInput) => ({
  package_id: d.packageId,
  kind: d.kind,
  sort_order: d.sortOrder,
  day_number: d.dayNumber ?? null,
  from_location: d.fromLocation,
  to_location: d.toLocation,
  local_time: d.localTime ?? null,
  timezone: d.timezone,
  operator_name: d.operatorName ?? null,
  operator_pending: d.operatorPending,
  vehicle_type: d.vehicleType,
  vehicle_count: d.vehicleCount,
  seat_capacity: d.seatCapacity,
  luggage_capacity: d.luggageCapacity ?? null,
  air_conditioned: d.airConditioned,
  accessible: d.accessible,
  notes: d.notes ?? null,
  inclusion: d.inclusion,
  updated_at: new Date().toISOString(),
});

const versionListSchema = z.array(
  z.object({ id: z.string(), departure_id: z.string(), version_no: z.number(), source: z.string(), published_at: z.string(), content_hash: z.string() })
);

/** Admin: structured travel plan, audience, publication and amendments for v2 pools. */
@Injectable()
export class CatalogV2AdminService {
  constructor(private readonly rls: RlsSupabaseService, private readonly cache: RedisService) {}

  private db() {
    return this.rls.get();
  }

  private async invalidate() {
    await this.cache.invalidate("umrah-packages");
  }

  /** Everything the pool editor needs beyond the legacy package form. */
  async structure(packageId: string) {
    const db = this.db();
    const [flights, transfers, hotels, media, departures, versions, amendments] = await Promise.all([
      db.from("umrah_package_flight_plans").select("*").eq("package_id", packageId).order("direction").order("leg_no"),
      db.from("umrah_package_transfers").select("*").eq("package_id", packageId).order("sort_order").order("created_at"),
      db.from("umrah_package_hotels").select("*").eq("package_id", packageId).order("sort_order").order("created_at"),
      db.from("umrah_package_media").select("*").eq("package_id", packageId).is("archived_at", null).order("sort_order").order("created_at"),
      db
        .from("umrah_package_departures")
        .select(
          "id, departure_date, return_date, total_seats, booked_seats, offline_seats, status, booking_mode, formation_status, formation_closes_at, payment_cutoff_at, payment_window_hours, request_terms, offer_model, version_id, audience, direct_enrollment, agency_enrollment, confirmation_deadline, revision, activation_error, umrah_departure_agencies(agency_id, agencies(name, status))"
        )
        .eq("package_id", packageId)
        .order("departure_date"),
      db.from("umrah_package_versions").select("id, departure_id, version_no, source, published_at, content_hash").eq("package_id", packageId).order("version_no", { ascending: false }),
      db.from("umrah_offer_amendments").select("*").in("status", ["proposed"]),
    ]);
    for (const r of [flights, transfers, hotels, media, departures, versions, amendments]) throwIfDbError(r.error, "The pool could not be loaded.");
    const departureIds = new Set((departures.data ?? []).map((d) => d.id as string));
    const blockers = await Promise.all(
      (departures.data ?? [])
        .filter((d) => d.offer_model === "versioned" && d.booking_mode === "request_then_pay")
        .map(async (d) => [d.id as string, await this.blockers(d.id as string)] as const)
    );
    return {
      flights: flights.data ?? [],
      transfers: transfers.data ?? [],
      hotels: hotels.data ?? [],
      media: media.data ?? [],
      departures: departures.data ?? [],
      versions: versionListSchema.parse(versions.data ?? []),
      amendments: (amendments.data ?? []).filter((a) => departureIds.has(a.departure_id as string)),
      blockers: Object.fromEntries(blockers),
    };
  }

  // ---- flights ----

  async saveFlightPlan(d: FlightPlanInput) {
    const row = flightRow(d);
    const { error } = d.planId
      ? await this.db().from("umrah_package_flight_plans").update(row).eq("id", d.planId).eq("package_id", d.packageId)
      : await this.db().from("umrah_package_flight_plans").insert(row);
    if (error?.code === "23505") throw new BadRequestException("This leg number is already used.");
    throwIfDbError(error, "The flight could not be saved.");
    await this.invalidate();
  }

  async deleteFlightPlan(packageId: string, planId: string) {
    const { error } = await this.db().from("umrah_package_flight_plans").delete().eq("id", planId).eq("package_id", packageId);
    throwIfDbError(error, "The flight could not be removed.");
    await this.invalidate();
  }

  // ---- transfers ----

  async saveTransfer(d: TransferInput) {
    const row = transferRow(d);
    const { error } = d.transferId
      ? await this.db().from("umrah_package_transfers").update(row).eq("id", d.transferId).eq("package_id", d.packageId)
      : await this.db().from("umrah_package_transfers").insert(row);
    throwIfDbError(error, "The transfer could not be saved.");
    await this.invalidate();
  }

  async deleteTransfer(packageId: string, transferId: string) {
    const { error } = await this.db().from("umrah_package_transfers").delete().eq("id", transferId).eq("package_id", packageId);
    if (error?.code === "23503") throw new BadRequestException("Remove its photos first.");
    throwIfDbError(error, "The transfer could not be removed.");
    await this.invalidate();
  }

  // ---- hotel details ----

  async saveHotelDetails(d: HotelDetailsInput) {
    const { data, error } = await this.db()
      .from("umrah_package_hotels")
      .update({
        address: d.address,
        stay_start_day: d.stayStartDay,
        nights: d.nights,
        room_description: d.roomDescription,
        meal_plan: d.mealPlan,
        amenities: d.amenities,
        accessibility_info: d.accessibilityInfo ?? null,
        check_in_time: d.checkInTime ?? null,
        check_out_time: d.checkOutTime ?? null,
        property_basis: d.propertyBasis,
      })
      .eq("id", d.hotelRowId)
      .eq("package_id", d.packageId)
      .select("id");
    throwIfDbError(error, "The hotel could not be saved.");
    if (!data?.length) throw new NotFoundException("Hotel not found.");
    await this.invalidate();
  }

  // ---- hotel and vehicle photos ----

  async signMedia(packageId: string, subject: "hotel" | "vehicle", subjectId: string, name: string) {
    const path = `${packageId}/${subject}/${subjectId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}-${name.replace(/[^a-zA-Z0-9.\-_]/g, "_")}`;
    const { data, error } = await this.db().storage.from(IMAGES_BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw new BadRequestException("Upload could not be started.");
    return { path: data.path, signedUrl: data.signedUrl };
  }

  async commitMedia(input: { packageId: string; subject: "hotel" | "vehicle"; subjectId: string; path: string; altText: string }) {
    const prefix = `${input.packageId}/${input.subject}/${input.subjectId}/`;
    if (!input.path.startsWith(prefix) || input.path.includes("..") || input.path.slice(prefix.length).includes("/")) {
      throw new BadRequestException("Unknown file.");
    }
    const { data: exists } = await this.db().storage.from(IMAGES_BUCKET).exists(input.path);
    if (!exists) throw new BadRequestException("The file didn't finish uploading.");
    const { count } = await this.db()
      .from("umrah_package_media")
      .select("id", { count: "exact", head: true })
      .eq(input.subject === "hotel" ? "hotel_id" : "transfer_id", input.subjectId)
      .is("archived_at", null);
    const { error } = await this.db().from("umrah_package_media").insert({
      package_id: input.packageId,
      purpose: input.subject,
      hotel_id: input.subject === "hotel" ? input.subjectId : null,
      transfer_id: input.subject === "vehicle" ? input.subjectId : null,
      storage_path: input.path,
      alt_text: input.altText,
      sort_order: count ?? 0,
    });
    if (error) {
      await this.db().storage.from(IMAGES_BUCKET).remove([input.path]);
      throwIfDbError(error, "The photo could not be saved.");
    }
    await this.invalidate();
  }

  /** Photos in a published version stay on disk as offer evidence. */
  async removeMedia(packageId: string, mediaId: string) {
    const { data: media, error } = await this.db().from("umrah_package_media").select("id, storage_path").eq("id", mediaId).eq("package_id", packageId).maybeSingle();
    throwIfDbError(error, "The photo could not be removed.");
    if (!media) throw new NotFoundException("Photo not found.");
    const { data: versions, error: vError } = await this.db().from("umrah_package_versions").select("snapshot").eq("package_id", packageId);
    throwIfDbError(vError, "The photo could not be removed.");
    const referenced = (versions ?? []).some((v) => JSON.stringify(v.snapshot).includes(`"${media.storage_path}"`));
    if (referenced) {
      const { error: aError } = await this.db().from("umrah_package_media").update({ archived_at: new Date().toISOString() }).eq("id", mediaId);
      throwIfDbError(aError, "The photo could not be removed.");
    } else {
      const { error: dError } = await this.db().from("umrah_package_media").delete().eq("id", mediaId);
      throwIfDbError(dError, "The photo could not be removed.");
      await this.db().storage.from(IMAGES_BUCKET).remove([media.storage_path]);
    }
    await this.invalidate();
  }

  // ---- audience, validation, publication ----

  async setAudience(d: DepartureAudienceInput) {
    const { error } = await this.db().rpc("admin_set_umrah_departure_audience", {
      p_departure: d.departureId,
      p_audience: d.audience,
      p_direct: d.directEnrollment,
      p_agency_policy: d.agencyPolicy,
      p_agency_ids: d.agencyPolicy === "selected" ? d.agencyIds : [],
      p_expected_revision: d.expectedRevision,
    });
    throwIfUmrahRpcError(error, "The audience could not be saved.");
    await this.invalidate();
  }

  async blockers(departureId: string) {
    const { data, error } = await this.db().rpc("umrah_departure_publication_blockers", { p_departure: departureId });
    throwIfUmrahRpcError(error, "Publication checks could not run.");
    return z.array(publicationBlockerSchema).parse(data ?? []);
  }

  async publish(departureId: string, expectedRevision: number) {
    const { data, error } = await this.db().rpc("admin_publish_umrah_departure", { p_departure: departureId, p_expected_revision: expectedRevision });
    throwIfUmrahRpcError(error, "The pool could not be published.");
    await this.invalidate();
    return { versionId: z.string().parse(data) };
  }

  async version(versionId: string) {
    const { data, error } = await this.db().from("umrah_package_versions").select("id, version_no, published_at, source, snapshot").eq("id", versionId).maybeSingle();
    throwIfDbError(error, "The offer could not be loaded.");
    if (!data) throw new NotFoundException("Offer not found.");
    return { ...data, snapshot: offerSnapshotSchema.parse(data.snapshot) };
  }

  // ---- amendments ----

  async proposeAmendment(input: { departureId: string; newDepartureDate?: string; reason: string; acceptanceDeadline: string }) {
    const { data, error } = await this.db().rpc("admin_propose_umrah_amendment", {
      p_departure: input.departureId,
      p_new_departure_date: input.newDepartureDate ?? null,
      p_reason: input.reason,
      p_acceptance_deadline: input.acceptanceDeadline,
    });
    throwIfUmrahRpcError(error, "The amendment could not be proposed.");
    return { amendmentId: z.string().parse(data) };
  }

  async amendmentDetail(amendmentId: string) {
    const { data, error } = await this.db().from("umrah_offer_amendments").select("*, umrah_offer_amendment_responses(request_id, decision, decided_at)").eq("id", amendmentId).maybeSingle();
    throwIfDbError(error, "The amendment could not be loaded.");
    if (!data) throw new NotFoundException("Amendment not found.");
    return data;
  }

  async applyAmendment(amendmentId: string) {
    const { data, error } = await this.db().rpc("admin_apply_umrah_amendment", { p_amendment: amendmentId });
    throwIfUmrahRpcError(error, "The amendment could not be applied.");
    await this.invalidate();
    return { versionId: z.string().parse(data) };
  }

  async withdrawAmendment(amendmentId: string) {
    const { error } = await this.db().rpc("admin_withdraw_umrah_amendment", { p_amendment: amendmentId });
    throwIfUmrahRpcError(error, "The amendment could not be withdrawn.");
  }

  // ---- monitoring ----

  async poolSummary(departureId: string) {
    const { data, error } = await this.db().rpc("admin_umrah_pool_summary", { p_departure: departureId });
    throwIfUmrahRpcError(error, "The pool summary could not be loaded.");
    return z
      .object({
        totalSeats: z.number(),
        allocated: z.number(),
        remaining: z.number(),
        paid: z.coerce.number(),
        ready: z.coerce.number(),
        direct: z.object({ allocated: z.coerce.number(), paid: z.coerce.number(), ready: z.coerce.number() }),
        agencies: z.array(z.object({ agencyId: z.string(), name: z.string(), allocated: z.coerce.number(), paid: z.coerce.number().nullable(), ready: z.coerce.number().nullable() })),
        cases: z.record(z.string(), z.number()),
      })
      .parse(data);
  }

  async opsMonitor() {
    const { data, error } = await this.db().rpc("admin_umrah_ops_monitor");
    throwIfUmrahRpcError(error, "Operations status could not be loaded.");
    return z
      .object({
        poolsAwaitingConfirmation: z.number(),
        confirmationOverdue: z.number(),
        paymentReviewsOverdue: z.number(),
        reconciliationOpen: z.number(),
        unassignedPaidCases: z.number(),
        unacceptedAssignments: z.number(),
        awaitingReview: z.number(),
        openExceptions: z.number(),
        payablesPending: z.number(),
        emailFailed: z.number(),
        oldestPendingEmailAt: z.string().nullable(),
      })
      .parse(data);
  }

  async paymentAlerts() {
    const { data, error } = await this.db()
      .from("umrah_pool_events")
      .select("id, kind, last_error, created_at, departure_id, request:umrah_pool_requests(id, reference)")
      .in("kind", ["payment_reconciliation", "payment_review_overdue"])
      .is("processed_at", null)
      .order("created_at")
      .limit(100);
    throwIfDbError(error, "Payment alerts could not be loaded.");
    return data ?? [];
  }

  async resolvePaymentAlert(eventId: string) {
    const { error } = await this.db().rpc("admin_resolve_umrah_pool_event", { p_event: eventId });
    throwIfUmrahRpcError(error, "The alert could not be resolved.");
  }
}
