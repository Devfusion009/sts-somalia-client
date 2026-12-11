"use server";

import { revalidatePath } from "next/cache";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { getServerTrpcForActions, trpcErrorMessage } from "@/lib/trpc/server";

/** Admin form adapters for v2 pools, fulfillment review, payables and setters. The API validates. */

export type V2ActionState = { error: string | null; ok?: string; blockers?: { field?: string; code?: string; message: string }[] } | null;

function str(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}
function opt(form: FormData, key: string) {
  return str(form, key) || undefined;
}
function int(form: FormData, key: string, fallback = 0) {
  const v = str(form, key);
  return v === "" ? fallback : Number(v);
}
function optInt(form: FormData, key: string) {
  const v = str(form, key);
  return v === "" ? undefined : Number(v);
}
function bool(form: FormData, key: string) {
  return form.get(key) === "on" || form.get(key) === "true";
}

function revalidatePool(packageId?: string) {
  if (packageId) revalidatePath(`/admin/catalog/umrah/${packageId}`);
  revalidatePath("/admin/umrah/pool", "layout");
  revalidatePath("/umrah", "layout");
}
function revalidateFulfillment() {
  revalidatePath("/admin/umrah/fulfillment", "layout");
  revalidatePath("/admin/umrah/payables");
  revalidatePath("/umrah-setter", "layout");
  revalidatePath("/agent/umrah", "layout");
  revalidatePath("/account", "layout");
}

async function run(call: () => Promise<unknown>, fallback: string, ok: string, after: () => void): Promise<V2ActionState> {
  await requirePlatformAdmin();
  try {
    await call();
  } catch (error) {
    return { error: trpcErrorMessage(error, fallback) };
  }
  after();
  return { error: null, ok };
}

const trpc = () => getServerTrpcForActions();

// ---- structure ----

export async function saveFlightPlan(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  return run(
    async () =>
      (await trpc()).umrah.admin.pools.saveFlight.mutate({
        packageId,
        planId: opt(form, "planId"),
        direction: str(form, "direction") as "outbound",
        legNo: int(form, "legNo", 1),
        originIata: str(form, "originIata"),
        destinationIata: str(form, "destinationIata"),
        originTz: str(form, "originTz"),
        destinationTz: str(form, "destinationTz"),
        departDayOffset: int(form, "departDayOffset"),
        departLocalTime: opt(form, "departLocalTime"),
        arriveDayOffset: int(form, "arriveDayOffset"),
        arriveLocalTime: opt(form, "arriveLocalTime"),
        schedulePending: bool(form, "schedulePending"),
        airline: opt(form, "airline"),
        flightNumber: opt(form, "flightNumber"),
        cabinClass: (str(form, "cabinClass") || "economy") as "economy",
        baggageNote: opt(form, "baggageNote"),
        inclusion: (str(form, "inclusion") || "included") as "included",
        substitutionNote: opt(form, "substitutionNote"),
      }),
    "The flight could not be saved.",
    "Flight saved.",
    () => revalidatePool(packageId)
  );
}

export async function deleteFlightPlan(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  return run(
    async () => (await trpc()).umrah.admin.pools.deleteFlight.mutate({ packageId, rowId: str(form, "rowId") }),
    "The flight could not be removed.",
    "Flight removed.",
    () => revalidatePool(packageId)
  );
}

export async function saveTransfer(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  return run(
    async () =>
      (await trpc()).umrah.admin.pools.saveTransfer.mutate({
        packageId,
        transferId: opt(form, "transferId"),
        kind: str(form, "kind") as "arrival_pickup",
        sortOrder: int(form, "sortOrder"),
        dayNumber: optInt(form, "dayNumber"),
        fromLocation: str(form, "fromLocation"),
        toLocation: str(form, "toLocation"),
        localTime: opt(form, "localTime"),
        timezone: str(form, "timezone") || "Asia/Riyadh",
        operatorName: opt(form, "operatorName"),
        operatorPending: bool(form, "operatorPending"),
        vehicleType: str(form, "vehicleType") as "coach",
        vehicleCount: int(form, "vehicleCount", 1),
        seatCapacity: int(form, "seatCapacity", 1),
        luggageCapacity: optInt(form, "luggageCapacity"),
        airConditioned: bool(form, "airConditioned"),
        accessible: bool(form, "accessible"),
        notes: opt(form, "notes"),
        inclusion: (str(form, "inclusion") || "included") as "included",
      }),
    "The transfer could not be saved.",
    "Transfer saved.",
    () => revalidatePool(packageId)
  );
}

export async function deleteTransfer(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  return run(
    async () => (await trpc()).umrah.admin.pools.deleteTransfer.mutate({ packageId, rowId: str(form, "rowId") }),
    "The transfer could not be removed.",
    "Transfer removed.",
    () => revalidatePool(packageId)
  );
}

export async function saveHotelDetails(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  return run(
    async () =>
      (await trpc()).umrah.admin.pools.saveHotelDetails.mutate({
        packageId,
        hotelRowId: str(form, "hotelRowId"),
        address: str(form, "address"),
        stayStartDay: int(form, "stayStartDay", 1),
        nights: int(form, "nights", 1),
        roomDescription: str(form, "roomDescription"),
        mealPlan: str(form, "mealPlan") as "breakfast",
        amenities: str(form, "amenities")
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
        accessibilityInfo: opt(form, "accessibilityInfo"),
        checkInTime: opt(form, "checkInTime"),
        checkOutTime: opt(form, "checkOutTime"),
        propertyBasis: (str(form, "propertyBasis") || "named") as "named",
      }),
    "The hotel could not be saved.",
    "Hotel saved.",
    () => revalidatePool(packageId)
  );
}

/** Two phases: sign returns an upload URL, commit records the uploaded photo. */
export type MediaUploadState = (NonNullable<V2ActionState> & { upload?: { path: string; signedUrl: string } }) | null;

export async function packageMediaUpload(_prev: MediaUploadState, form: FormData): Promise<MediaUploadState> {
  await requirePlatformAdmin();
  const packageId = str(form, "packageId");
  const subject = str(form, "subject") as "hotel" | "vehicle";
  const subjectId = str(form, "subjectId");
  try {
    if (str(form, "phase") === "sign") {
      const upload = await (await trpc()).umrah.admin.pools.signMedia.mutate({
        packageId,
        subject,
        subjectId,
        name: str(form, "name"),
        type: str(form, "type") as "image/jpeg",
        size: Number(form.get("size") ?? 0),
      });
      return { error: null, upload };
    }
    await (await trpc()).umrah.admin.pools.commitMedia.mutate({ packageId, subject, subjectId, path: str(form, "path"), altText: str(form, "altText") });
  } catch (error) {
    return { error: trpcErrorMessage(error, "The photo could not be uploaded.") };
  }
  revalidatePool(packageId);
  return { error: null, ok: "Photo added." };
}

export async function removePackageMedia(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  return run(
    async () => (await trpc()).umrah.admin.pools.removeMedia.mutate({ packageId, mediaId: str(form, "mediaId") }),
    "The photo could not be removed.",
    "Photo removed.",
    () => revalidatePool(packageId)
  );
}

// ---- audience and publication ----

export async function setDepartureAudience(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  const audience = str(form, "audience") as "public" | "selected_agencies";
  return run(
    async () =>
      (await trpc()).umrah.admin.pools.setAudience.mutate({
        departureId: str(form, "departureId"),
        audience,
        directEnrollment: audience === "public" && bool(form, "directEnrollment"),
        agencyPolicy: (audience === "selected_agencies" ? "selected" : str(form, "agencyPolicy")) as "none",
        agencyIds: form.getAll("agencyIds").map(String),
        expectedRevision: int(form, "expectedRevision"),
      }),
    "The audience could not be saved.",
    "Audience saved.",
    () => revalidatePool(packageId)
  );
}

export async function publishDeparture(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  await requirePlatformAdmin();
  const packageId = str(form, "packageId");
  const departureId = str(form, "departureId");
  const api = await trpc();
  try {
    const blockers = await api.umrah.admin.pools.validatePublication.query({ departureId });
    if (blockers.length) return { error: "Complete the pool before publishing.", blockers };
    await api.umrah.admin.pools.publish.mutate({ departureId, expectedRevision: int(form, "expectedRevision") });
  } catch (error) {
    return { error: trpcErrorMessage(error, "The pool could not be published.") };
  }
  revalidatePool(packageId);
  return { error: null, ok: "Pool published." };
}

// ---- amendments ----

export async function proposeAmendment(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  const deadline = str(form, "acceptanceDeadline");
  return run(
    async () =>
      (await trpc()).umrah.admin.pools.proposeAmendment.mutate({
        departureId: str(form, "departureId"),
        newDepartureDate: opt(form, "newDepartureDate"),
        reason: str(form, "reason"),
        acceptanceDeadline: deadline ? new Date(`${deadline}:00+03:00`).toISOString() : "",
      }),
    "The change could not be proposed.",
    "Change sent to travellers.",
    () => revalidatePool(packageId)
  );
}

export async function amendmentDecision(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const packageId = str(form, "packageId");
  const amendmentId = str(form, "amendmentId");
  const apply = str(form, "decision") === "apply";
  return run(
    async () =>
      apply
        ? (await trpc()).umrah.admin.pools.applyAmendment.mutate({ amendmentId })
        : (await trpc()).umrah.admin.pools.withdrawAmendment.mutate({ amendmentId }),
    "The change could not be updated.",
    apply ? "Change applied." : "Change withdrawn.",
    () => {
      revalidatePool(packageId);
      revalidateFulfillment();
    }
  );
}

export async function resolvePaymentAlert(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(
    async () => (await trpc()).umrah.admin.pools.resolvePaymentAlert.mutate({ eventId: str(form, "eventId") }),
    "The alert could not be resolved.",
    "Resolved.",
    () => revalidatePath("/admin/umrah/fulfillment", "layout")
  );
}

// ---- fulfillment review ----

export async function assignSetter(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const caseIds = form.getAll("caseIds").map(String).filter(Boolean);
  if (!caseIds.length) return { error: "Select at least one booking." };
  return run(
    async () => (await trpc()).umrah.admin.fulfillment.assign.mutate({ caseIds, setterId: str(form, "setterId") }),
    "The assignment could not be saved.",
    caseIds.length === 1 ? "Assigned." : `${caseIds.length} bookings assigned.`,
    revalidateFulfillment
  );
}

export async function adminReviewCase(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const caseId = str(form, "caseId");
  const expectedRevision = int(form, "expectedRevision");
  const approve = str(form, "decision") === "approve";
  return run(
    async () =>
      approve
        ? (await trpc()).umrah.admin.fulfillment.approve.mutate({ caseId, expectedRevision })
        : (await trpc()).umrah.admin.fulfillment.requestChanges.mutate({ caseId, expectedRevision, note: str(form, "note") }),
    approve ? "The case could not be approved." : "Changes could not be requested.",
    approve ? "Travel confirmed." : "Returned to the setter.",
    revalidateFulfillment
  );
}

// ---- payables ----

export async function decidePayable(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const approve = str(form, "decision") === "approve";
  return run(
    async () => (await trpc()).umrah.admin.supplierPayables.decide.mutate({ payableId: str(form, "payableId"), approve, note: opt(form, "note") }),
    "The payable could not be updated.",
    approve ? "Payable approved." : "Payable rejected.",
    revalidateFulfillment
  );
}

export async function settlePayable(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(
    async () => (await trpc()).umrah.admin.supplierPayables.recordSettlement.mutate({ payableId: str(form, "payableId"), reference: str(form, "reference") }),
    "The settlement could not be recorded.",
    "Settlement recorded.",
    revalidateFulfillment
  );
}

// ---- setters ----

export async function grantSetter(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(
    async () => (await trpc()).umrah.admin.staff.grant.mutate({ email: str(form, "email") }),
    "Access could not be granted.",
    "Setter added.",
    () => revalidatePath("/admin/umrah/setters")
  );
}

export async function revokeSetter(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(
    async () => (await trpc()).umrah.admin.staff.revoke.mutate({ roleId: str(form, "roleId"), reason: opt(form, "reason") }),
    "Access could not be revoked.",
    "Access revoked.",
    () => {
      revalidatePath("/admin/umrah/setters");
      revalidateFulfillment();
    }
  );
}
