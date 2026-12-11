"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { apiUpload, getServerTrpcForActions, trpcErrorMessage } from "@/lib/trpc/server";
import type { V2ActionState } from "./v2-admin-actions";

/**
 * Fulfillment commands shared by the setter, agency and admin workspaces.
 * The database decides who may run each one.
 */

function str(form: FormData, key: string) {
  return String(form.get(key) ?? "").trim();
}
function opt(form: FormData, key: string) {
  return str(form, key) || undefined;
}
function optNum(form: FormData, key: string) {
  const v = str(form, key);
  return v === "" ? null : Number(v);
}

/** Offset (ms) of an IANA zone at an instant. */
function zoneOffset(instant: number, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(instant))
      .map((p) => [p.type, p.value])
  );
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second) - instant;
}

/** "YYYY-MM-DDTHH:MM" wall time in a zone, as a UTC ISO instant. */
function zonedToUtc(local: string, timeZone: string) {
  const wall = Date.parse(`${local}:00Z`);
  if (!Number.isFinite(wall)) return undefined;
  try {
    let instant = wall - zoneOffset(wall, timeZone);
    instant = wall - zoneOffset(instant, timeZone);
    return new Date(instant).toISOString();
  } catch {
    return undefined;
  }
}

function revalidateCases() {
  revalidatePath("/umrah-setter", "layout");
  revalidatePath("/agent/umrah", "layout");
  revalidatePath("/admin/umrah/fulfillment", "layout");
  revalidatePath("/admin/umrah/payables");
  revalidatePath("/account", "layout");
}

async function run(call: () => Promise<unknown>, fallback: string, ok: string): Promise<V2ActionState> {
  await requireUser();
  try {
    await call();
  } catch (error) {
    return { error: trpcErrorMessage(error, fallback) };
  }
  revalidateCases();
  return { error: null, ok };
}

const trpc = () => getServerTrpcForActions();
const rev = (form: FormData) => Number(str(form, "expectedRevision") || 0);

export async function acceptCase(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(async () => (await trpc()).umrah.setter.accept.mutate({ caseId: str(form, "caseId"), expectedRevision: rev(form) }), "The assignment could not be accepted.", "Accepted.");
}

/** Coverage arrives as pilgrim checkboxes plus optional per-pilgrim ticket/room fields. */
export async function saveCaseItem(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const pilgrimIds = form.getAll("coverage").map(String).filter(Boolean);
  const dateTime = (key: string, tzKey: string) => {
    const v = str(form, key);
    return v ? zonedToUtc(v, str(form, tzKey) || "Asia/Riyadh") : undefined;
  };
  return run(
    async () =>
      (await trpc()).umrah.fulfillment.saveItem.mutate({
        caseId: str(form, "caseId"),
        expectedRevision: rev(form),
        item: {
          id: opt(form, "itemId"),
          kind: (opt(form, "kind") as "other" | "insurance" | undefined) ?? undefined,
          title: opt(form, "title"),
          status: str(form, "status") as "pending",
          supplierName: opt(form, "supplierName"),
          propertyName: opt(form, "propertyName"),
          confirmationRef: opt(form, "confirmationRef"),
          serviceDate: opt(form, "serviceDate"),
          endDate: opt(form, "endDate"),
          startsAt: dateTime("startsAt", "startsOffset"),
          endsAt: dateTime("endsAt", "endsOffset"),
          origin: opt(form, "origin"),
          destination: opt(form, "destination"),
          carrier: opt(form, "carrier"),
          flightNumber: opt(form, "flightNumber"),
          vehicleType: opt(form, "vehicleType"),
          vehicleCount: optNum(form, "vehicleCount"),
          seatCapacity: optNum(form, "seatCapacity"),
          luggageCapacity: optNum(form, "luggageCapacity"),
          roomCount: optNum(form, "roomCount"),
          costAmount: optNum(form, "costAmount"),
          costCurrency: opt(form, "costCurrency"),
          notes: opt(form, "notes"),
          expectedItemRevision: str(form, "itemRevision") === "" ? undefined : Number(str(form, "itemRevision")),
          coverage: form.has("coverageSubmitted")
            ? pilgrimIds.map((pilgrimId) => ({ pilgrimId, ticketNumber: opt(form, `ticket_${pilgrimId}`), roomLabel: opt(form, `room_${pilgrimId}`) }))
            : undefined,
        },
      }),
    "The service could not be saved.",
    "Saved."
  );
}

export async function deleteCaseItem(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(
    async () => (await trpc()).umrah.fulfillment.deleteItem.mutate({ caseId: str(form, "caseId"), expectedRevision: rev(form), itemId: str(form, "itemId") }),
    "The service could not be removed.",
    "Removed."
  );
}

export async function uploadCaseEvidence(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  await requireUser();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file to upload." };
  const body = new FormData();
  for (const key of ["itemId", "docType", "title", "visibility", "pilgrimId"]) body.set(key, str(form, key));
  body.set("file", file, file.name);
  const { error } = await apiUpload("/umrah/fulfillment-evidence", body);
  if (error) return { error };
  revalidateCases();
  return { error: null, ok: "File added." };
}

export async function removeCaseEvidence(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(async () => (await trpc()).umrah.fulfillment.removeEvidence.mutate({ documentId: str(form, "documentId") }), "The file could not be removed.", "File removed.");
}

/** Short-lived link for one document the caller may read. */
export async function openCaseDocument(documentId: string): Promise<{ url: string | null; error: string | null }> {
  await requireUser();
  try {
    const { url } = await (await trpc()).umrah.fulfillment.signDocument.mutate({ documentId });
    return { url, error: null };
  } catch (error) {
    return { url: null, error: trpcErrorMessage(error, "The file could not be opened.") };
  }
}

export async function submitCase(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  await requireUser();
  try {
    const result = await (await trpc()).umrah.fulfillment.submit.mutate({ caseId: str(form, "caseId"), expectedRevision: rev(form) });
    revalidateCases();
    if (!result.submitted) return { error: "Complete these before submitting.", blockers: result.blockers };
  } catch (error) {
    return { error: trpcErrorMessage(error, "The case could not be submitted.") };
  }
  return { error: null, ok: "Submitted for review." };
}

export async function reportCaseException(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(async () => (await trpc()).umrah.fulfillment.reportException.mutate({ caseId: str(form, "caseId"), summary: str(form, "summary") }), "The issue could not be reported.", "Issue reported.");
}

export async function resolveCaseException(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(async () => (await trpc()).umrah.fulfillment.resolveException.mutate({ caseId: str(form, "caseId") }), "The issue could not be resolved.", "Issue resolved.");
}

export async function agencyReviewCase(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  const caseId = str(form, "caseId");
  const expectedRevision = rev(form);
  const approve = str(form, "decision") === "approve";
  return run(
    async () =>
      approve
        ? (await trpc()).umrah.agentFulfillment.approve.mutate({ caseId, expectedRevision })
        : (await trpc()).umrah.agentFulfillment.requestChanges.mutate({ caseId, expectedRevision, note: str(form, "note") }),
    approve ? "The case could not be approved." : "Changes could not be requested.",
    approve ? "Travel confirmed." : "Returned for changes."
  );
}

export async function submitCasePayable(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(
    async () =>
      (await trpc()).umrah.fulfillment.submitPayable.mutate({
        itemId: str(form, "itemId"),
        idempotencyKey: str(form, "idempotencyKey"),
        payeeKind: str(form, "payeeKind") as "supplier",
        payeeName: str(form, "payeeName"),
        amount: Number(str(form, "amount")),
        currency: str(form, "currency"),
        supplierReference: str(form, "supplierReference"),
        invoiceDocumentId: opt(form, "invoiceDocumentId"),
      }),
    "The payable could not be submitted.",
    "Payable submitted."
  );
}

export async function withdrawCasePayable(_prev: V2ActionState, form: FormData): Promise<V2ActionState> {
  return run(async () => (await trpc()).umrah.fulfillment.withdrawPayable.mutate({ payableId: str(form, "payableId") }), "The payable could not be withdrawn.", "Payable withdrawn.");
}
