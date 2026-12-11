import { z } from "zod";
import { poolRequestPartySchema } from "./pool-request";

/**
 * Umrah v2 contracts: structured catalog, versioned offers, booking context,
 * fulfillment cases, setter assignment and supplier payables.
 */

const uuid = z.string().uuid();
const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");
const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM.");
const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
const revision = z.number().int().min(0);

/** IANA zones offered for Umrah routes; the database re-validates any zone. */
export const UMRAH_TIMEZONES = [
  "Africa/Mogadishu",
  "Africa/Nairobi",
  "Africa/Addis_Ababa",
  "Africa/Djibouti",
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Qatar",
  "Europe/Istanbul",
  "Africa/Cairo",
  "Europe/London",
  "UTC",
] as const;
const timezone = z.string().trim().min(3, "Select a time zone.").max(64);

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

export const UMRAH_ERROR_CODES = [
  "POOL_FULL",
  "POOL_CLOSED",
  "AGENCY_NOT_ELIGIBLE",
  "AGENCY_ACCESS_DENIED",
  "CUSTOMER_NOT_IN_AGENCY",
  "INVALID_CONTEXT",
  "VERSION_CHANGED",
  "IDEMPOTENCY_CONFLICT",
  "DUPLICATE_REQUEST",
  "PAYMENT_NOT_SETTLED",
  "CASE_NOT_ASSIGNED",
  "CASE_NOT_ACCEPTED",
  "CASE_NOT_ASSIGNABLE",
  "CASE_LOCKED",
  "SETTER_INACTIVE",
  "REVISION_CONFLICT",
  "FULFILLMENT_INCOMPLETE",
  "PUBLICATION_INCOMPLETE",
  "AMENDMENT_NOT_ACCEPTED",
  "DUPLICATE_PAYABLE",
  "DUPLICATE_SETTLEMENT",
  "OVER_BUDGET",
  "PAYABLE_LOCKED",
  "INVALID_AUDIENCE",
  "INVALID_ITEM",
  "INVALID_DOCUMENT",
  "INVALID_PAYABLE",
  "INVALID_REQUEST",
  "INVALID_ROLE",
  "FORBIDDEN",
  "NOT_FOUND",
  "AUTH_REQUIRED",
] as const;
export type UmrahErrorCode = (typeof UMRAH_ERROR_CODES)[number];

/** HTTP status per code; anything unlisted is a 400. */
export const UMRAH_ERROR_STATUS: Partial<Record<UmrahErrorCode, number>> = {
  REVISION_CONFLICT: 409,
  VERSION_CHANGED: 409,
  IDEMPOTENCY_CONFLICT: 409,
  DUPLICATE_REQUEST: 409,
  DUPLICATE_PAYABLE: 409,
  DUPLICATE_SETTLEMENT: 409,
  POOL_FULL: 409,
  FORBIDDEN: 403,
  AGENCY_ACCESS_DENIED: 403,
  CASE_NOT_ASSIGNED: 404,
  NOT_FOUND: 404,
  AUTH_REQUIRED: 401,
};

// ---------------------------------------------------------------------------
// Catalog authoring
// ---------------------------------------------------------------------------

export const HOTEL_MEAL_PLANS = ["room_only", "breakfast", "half_board", "full_board", "all_inclusive"] as const;
export const HOTEL_MEAL_PLAN_LABELS: Record<(typeof HOTEL_MEAL_PLANS)[number], string> = {
  room_only: "Room only",
  breakfast: "Breakfast",
  half_board: "Half board",
  full_board: "Full board",
  all_inclusive: "All inclusive",
};

export const hotelDetailsSchema = z.object({
  packageId: uuid,
  hotelRowId: uuid,
  address: z.string().trim().min(3, "Enter the address.").max(300),
  stayStartDay: z.number().int().min(1, "First night starts on day 1.").max(120),
  nights: z.number().int().min(1, "Enter at least one night.").max(120),
  roomDescription: z.string().trim().min(2, "Describe the room.").max(500),
  mealPlan: z.enum(HOTEL_MEAL_PLANS),
  amenities: z.array(z.string().trim().min(2).max(60)).max(30).default([]),
  accessibilityInfo: optional(500),
  checkInTime: localTime.optional(),
  checkOutTime: localTime.optional(),
  propertyBasis: z.enum(["named", "equivalent"]),
});
export type HotelDetailsInput = z.infer<typeof hotelDetailsSchema>;

export const FLIGHT_CABINS = ["economy", "premium_economy", "business", "first"] as const;

export const flightPlanSchema = z
  .object({
    packageId: uuid,
    planId: uuid.optional(),
    direction: z.enum(["outbound", "return"]),
    legNo: z.number().int().min(1).max(6),
    originIata: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter airport code."),
    destinationIata: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter airport code."),
    originTz: timezone,
    destinationTz: timezone,
    departDayOffset: z.number().int().min(-2).max(3).default(0),
    departLocalTime: localTime.optional(),
    arriveDayOffset: z.number().int().min(-2).max(4).default(0),
    arriveLocalTime: localTime.optional(),
    schedulePending: z.boolean(),
    airline: optional(80),
    flightNumber: optional(20),
    cabinClass: z.enum(FLIGHT_CABINS).default("economy"),
    baggageNote: optional(200),
    inclusion: z.enum(["included", "optional"]).default("included"),
    substitutionNote: optional(500),
  })
  .superRefine((v, ctx) => {
    if (v.originIata === v.destinationIata) ctx.addIssue({ code: "custom", path: ["destinationIata"], message: "Origin and destination must differ." });
    if (!v.schedulePending && (!v.departLocalTime || !v.arriveLocalTime)) {
      ctx.addIssue({ code: "custom", path: ["departLocalTime"], message: "Enter both times or mark the schedule pending." });
    }
    if (!v.schedulePending && !v.airline) ctx.addIssue({ code: "custom", path: ["airline"], message: "Enter the airline." });
  });
export type FlightPlanInput = z.infer<typeof flightPlanSchema>;

export const TRANSFER_KINDS = ["arrival_pickup", "departure_drop", "intercity", "hotel_transfer", "tour"] as const;
export const TRANSFER_KIND_LABELS: Record<(typeof TRANSFER_KINDS)[number], string> = {
  arrival_pickup: "Arrival pickup",
  departure_drop: "Departure drop",
  intercity: "Makkah–Madinah",
  hotel_transfer: "Hotel transfer",
  tour: "Tour",
};
export const VEHICLE_TYPES = ["coach", "minibus", "van", "car", "train", "other"] as const;

export const transferSchema = z
  .object({
    packageId: uuid,
    transferId: uuid.optional(),
    kind: z.enum(TRANSFER_KINDS),
    sortOrder: z.number().int().min(0).max(99).default(0),
    dayNumber: z.number().int().min(1).max(120).optional(),
    fromLocation: z.string().trim().min(2, "Enter the pickup point.").max(160),
    toLocation: z.string().trim().min(2, "Enter the drop point.").max(160),
    localTime: localTime.optional(),
    timezone: timezone.default("Asia/Riyadh"),
    operatorName: optional(120),
    operatorPending: z.boolean(),
    vehicleType: z.enum(VEHICLE_TYPES),
    vehicleCount: z.number().int().min(1).max(50),
    seatCapacity: z.number().int().min(1).max(120),
    luggageCapacity: z.number().int().min(0).max(400).optional(),
    airConditioned: z.boolean().default(true),
    accessible: z.boolean().default(false),
    notes: optional(500),
    inclusion: z.enum(["included", "optional"]).default("included"),
  })
  .superRefine((v, ctx) => {
    if (!v.operatorPending && !v.operatorName) ctx.addIssue({ code: "custom", path: ["operatorName"], message: "Enter the operator or mark it pending." });
  });
export type TransferInput = z.infer<typeof transferSchema>;

export const mediaSignSchema = z.object({
  packageId: uuid,
  subject: z.enum(["hotel", "vehicle"]),
  subjectId: uuid,
  name: z.string().min(1).max(200),
  type: z.enum(["image/jpeg", "image/png", "image/webp"], { message: "Only JPG, PNG, or WebP images are accepted." }),
  size: z.number().positive().max(5 * 1024 * 1024, "Images must be 5 MB or smaller."),
});
export const mediaCommitSchema = z.object({
  packageId: uuid,
  subject: z.enum(["hotel", "vehicle"]),
  subjectId: uuid,
  path: z.string().min(1).max(400),
  altText: z.string().trim().min(2, "Describe the photo.").max(200),
});
export const mediaRefSchema = z.object({ packageId: uuid, mediaId: uuid });

export const departureAudienceSchema = z
  .object({
    departureId: uuid,
    audience: z.enum(["public", "selected_agencies"]),
    directEnrollment: z.boolean(),
    agencyPolicy: z.enum(["none", "all_eligible", "selected"]),
    agencyIds: z.array(uuid).max(200).default([]),
    expectedRevision: revision,
  })
  .superRefine((v, ctx) => {
    if (v.audience === "selected_agencies" && (v.directEnrollment || v.agencyPolicy !== "selected")) {
      ctx.addIssue({ code: "custom", path: ["audience"], message: "Selected-agency pools accept only the selected agencies." });
    }
    if (v.agencyPolicy === "selected" && v.agencyIds.length === 0) ctx.addIssue({ code: "custom", path: ["agencyIds"], message: "Select at least one agency." });
    if (v.audience === "public" && !v.directEnrollment && v.agencyPolicy === "none") {
      ctx.addIssue({ code: "custom", path: ["directEnrollment"], message: "Allow direct customers or agencies." });
    }
  });
export type DepartureAudienceInput = z.infer<typeof departureAudienceSchema>;

export const publishDepartureSchema = z.object({ departureId: uuid, expectedRevision: revision });

export const publicationBlockerSchema = z.object({ field: z.string(), message: z.string() });
export type PublicationBlocker = z.infer<typeof publicationBlockerSchema>;

export const proposeAmendmentSchema = z.object({
  departureId: uuid,
  newDepartureDate: isoDay.optional(),
  reason: z.string().trim().min(5, "Enter the reason.").max(2000),
  acceptanceDeadline: z.string().datetime({ offset: true }),
});
export const amendmentRefSchema = z.object({ amendmentId: uuid });
export const respondAmendmentSchema = z.object({ amendmentId: uuid, requestId: uuid, accept: z.boolean() });

// ---------------------------------------------------------------------------
// Offer snapshot (the immutable accepted offer)
// ---------------------------------------------------------------------------

const photo = z.object({ path: z.string(), alt: z.string() });
export const offerSnapshotSchema = z.object({
  schema: z.number(),
  package: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    tagline: z.string().nullable(),
    description: z.string().nullable(),
    durationDays: z.number(),
    organizer: z.string().nullable(),
    origin: z.string().nullable(),
    destination: z.string().nullable(),
    contact: z.object({ name: z.string().nullable(), phone: z.string().nullable(), email: z.string().nullable() }),
    includes: z.array(z.string()),
    mealsNote: z.string().nullable(),
    facilities: z.string().nullable(),
    images: z.array(z.string()),
    currency: z.string(),
  }),
  departure: z.object({
    id: z.string(),
    departureDate: z.string(),
    returnDate: z.string(),
    totalSeats: z.number(),
    formationClosesAt: z.string().nullable(),
    paymentCutoffAt: z.string().nullable(),
    paymentWindowHours: z.number(),
    terms: z.string().nullable(),
    audience: z.string(),
  }),
  pricing: z.object({ basePrice: z.coerce.number(), sharing: z.array(z.object({ sharing: z.number(), price: z.coerce.number() })) }),
  hotels: z.array(
    z.object({
      id: z.string(),
      city: z.string(),
      name: z.string(),
      starRating: z.number().nullable(),
      distanceToHaramM: z.number().nullable(),
      nights: z.number().nullable(),
      startDay: z.number().nullable(),
      checkIn: z.string().nullable(),
      checkOut: z.string().nullable(),
      roomType: z.string().nullable(),
      roomDescription: z.string().nullable(),
      mealPlan: z.string().nullable(),
      amenities: z.array(z.string()),
      accessibility: z.string().nullable(),
      checkInTime: z.string().nullable(),
      checkOutTime: z.string().nullable(),
      basis: z.string(),
      address: z.string().nullable(),
      photos: z.array(photo),
    })
  ),
  flights: z.array(
    z.object({
      id: z.string(),
      direction: z.enum(["outbound", "return"]),
      legNo: z.number(),
      origin: z.string(),
      destination: z.string(),
      originTz: z.string(),
      destinationTz: z.string(),
      departsAt: z.string().nullable(),
      arrivesAt: z.string().nullable(),
      schedulePending: z.boolean(),
      airline: z.string().nullable(),
      flightNumber: z.string().nullable(),
      cabin: z.string(),
      baggage: z.string().nullable(),
      inclusion: z.string(),
      substitution: z.string().nullable(),
    })
  ),
  transfers: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(TRANSFER_KINDS),
      day: z.number().nullable(),
      date: z.string().nullable(),
      from: z.string(),
      to: z.string(),
      localTime: z.string().nullable(),
      timezone: z.string(),
      operator: z.string().nullable(),
      operatorPending: z.boolean(),
      vehicleType: z.string(),
      vehicleCount: z.number(),
      seatCapacity: z.number(),
      luggageCapacity: z.number().nullable(),
      airConditioned: z.boolean(),
      accessible: z.boolean(),
      notes: z.string().nullable(),
      inclusion: z.string(),
      photos: z.array(photo),
    })
  ),
  itinerary: z.array(z.object({ day: z.number(), title: z.string(), description: z.string().nullable() })),
  requiredServices: z.array(z.object({ key: z.string(), kind: z.string(), title: z.string() }).passthrough()),
});
export type OfferSnapshot = z.infer<typeof offerSnapshotSchema>;

// ---------------------------------------------------------------------------
// Booking context
// ---------------------------------------------------------------------------

export const submitPoolRequestV2Schema = z
  .object({
    departureId: uuid,
    idempotencyKey: uuid,
    versionId: uuid.optional(),
    context: z.enum(["direct", "agency"]),
    agencyId: uuid.optional(),
    parties: z.array(poolRequestPartySchema).min(1).max(60),
    termsAccepted: z.literal(true),
  })
  .superRefine((v, ctx) => {
    if (v.context === "agency" && !v.agencyId) ctx.addIssue({ code: "custom", path: ["agencyId"], message: "Select the agency." });
    if (v.context === "direct" && v.agencyId) ctx.addIssue({ code: "custom", path: ["agencyId"], message: "Remove the agency for a personal request." });
    if (v.context === "direct" && v.parties.length !== 1) ctx.addIssue({ code: "custom", path: ["parties"], message: "Submit one party." });
  });
export type SubmitPoolRequestV2Input = z.infer<typeof submitPoolRequestV2Schema>;

// ---------------------------------------------------------------------------
// Fulfillment
// ---------------------------------------------------------------------------

export const CASE_STATUSES = [
  "unassigned",
  "assigned",
  "queued",
  "in_progress",
  "submitted_for_review",
  "changes_requested",
  "approved",
  "blocked",
  "cancelled",
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];
export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  unassigned: "Unassigned",
  assigned: "Assigned",
  queued: "Queued",
  in_progress: "In progress",
  submitted_for_review: "In review",
  changes_requested: "Needs changes",
  approved: "Approved",
  blocked: "Blocked",
  cancelled: "Cancelled",
};

export const ITEM_KINDS = ["outbound_flight", "return_flight", "hotel_stay", "transfer", "visa", "insurance", "other"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const ITEM_KIND_LABELS: Record<ItemKind, string> = {
  outbound_flight: "Outbound flight",
  return_flight: "Return flight",
  hotel_stay: "Hotel stay",
  transfer: "Transfer",
  visa: "Visa",
  insurance: "Insurance",
  other: "Other",
};
export const ITEM_STATUSES = ["pending", "arranging", "reserved", "confirmed", "failed", "unknown", "cancelled"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  pending: "Pending",
  arranging: "Arranging",
  reserved: "Reserved",
  confirmed: "Confirmed",
  failed: "Failed",
  unknown: "Outcome unknown",
  cancelled: "Cancelled",
};

export const EVIDENCE_DOC_TYPES = ["e_ticket", "hotel_voucher", "transfer_voucher", "visa", "insurance", "itinerary", "supplier_invoice", "other"] as const;
export type EvidenceDocType = (typeof EVIDENCE_DOC_TYPES)[number];
export const EVIDENCE_DOC_LABELS: Record<EvidenceDocType, string> = {
  e_ticket: "E-ticket",
  hotel_voucher: "Hotel voucher",
  transfer_voucher: "Transfer voucher",
  visa: "Visa",
  insurance: "Insurance",
  itinerary: "Itinerary",
  supplier_invoice: "Supplier invoice",
  other: "Other",
};

const optionalNumber = (min: number, max: number) => z.number().int().min(min).max(max).nullable().optional();

export const fulfillmentItemSchema = z.object({
  id: uuid.optional(),
  kind: z.enum(["insurance", "other"]).optional(),
  title: optional(200),
  status: z.enum(ITEM_STATUSES),
  supplierName: optional(160),
  propertyName: optional(200),
  confirmationRef: optional(120),
  serviceDate: isoDay.optional(),
  endDate: isoDay.optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
  origin: optional(80),
  destination: optional(80),
  originTz: optional(64),
  destinationTz: optional(64),
  carrier: optional(80),
  flightNumber: optional(20),
  vehicleType: optional(40),
  vehicleCount: optionalNumber(1, 50),
  seatCapacity: optionalNumber(1, 120),
  luggageCapacity: optionalNumber(0, 400),
  roomCount: optionalNumber(1, 60),
  costAmount: z.number().min(0).max(10_000_000).nullable().optional(),
  costCurrency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).optional(),
  notes: optional(2000),
  expectedItemRevision: revision.optional(),
  coverage: z
    .array(z.object({ pilgrimId: uuid, ticketNumber: optional(40), roomLabel: optional(40) }))
    .max(60)
    .optional(),
});
export type FulfillmentItemInput = z.infer<typeof fulfillmentItemSchema>;

export const saveItemSchema = z.object({ caseId: uuid, expectedRevision: revision, item: fulfillmentItemSchema });
export const caseRefSchema = z.object({ caseId: uuid });
export const caseRevisionSchema = z.object({ caseId: uuid, expectedRevision: revision });
export const deleteItemSchema = z.object({ caseId: uuid, expectedRevision: revision, itemId: uuid });
export const requestChangesSchema = z.object({ caseId: uuid, expectedRevision: revision, note: z.string().trim().min(3, "Enter what needs to change.").max(2000) });
export const exceptionSchema = z.object({ caseId: uuid, summary: z.string().trim().min(3, "Describe the issue.").max(1000) });
export const assignSetterSchema = z.object({ caseIds: z.array(uuid).min(1).max(100), setterId: uuid });
export const documentIdSchema = z.object({ documentId: uuid });

export const caseQueueFilterSchema = z.object({
  status: z.enum(CASE_STATUSES).optional(),
  departureId: uuid.optional(),
  setterId: uuid.optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(25),
});
export type CaseQueueFilter = z.infer<typeof caseQueueFilterSchema>;

export const readinessBlockerSchema = z.object({ code: z.string(), message: z.string(), itemId: z.string().optional() });
export type ReadinessBlocker = z.infer<typeof readinessBlockerSchema>;

export const PAYEE_KINDS = ["supplier", "agency_reimbursement"] as const;
export const submitPayableSchema = z.object({
  itemId: uuid,
  idempotencyKey: uuid,
  payeeKind: z.enum(PAYEE_KINDS),
  payeeName: z.string().trim().min(2, "Enter who is paid.").max(160),
  amount: z.number().positive("Enter the amount.").max(10_000_000).multipleOf(0.01),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code."),
  supplierReference: z.string().trim().min(2, "Enter the supplier reference.").max(120),
  invoiceDocumentId: uuid.optional(),
});
export const payableRefSchema = z.object({ payableId: uuid });
export const decidePayableSchema = z.object({ payableId: uuid, approve: z.boolean(), note: optional(1000) });
export const settlePayableSchema = z.object({ payableId: uuid, reference: z.string().trim().min(3, "Enter the payment reference.").max(120) });
export const payableFilterSchema = z.object({ status: z.enum(["submitted", "approved", "rejected", "settled", "cancelled"]).optional() });

export const grantStaffRoleSchema = z.object({ email: z.string().trim().email("Enter a valid email.") });
export const revokeStaffRoleSchema = z.object({ roleId: uuid, reason: optional(500) });

/** Customer-facing timeline. Payment is never shown as travel confirmation. */
export const UMRAH_CUSTOMER_TIMELINE = [
  { key: "requested", label: "Request received" },
  { key: "forming", label: "Group forming" },
  { key: "payment_due", label: "Payment due" },
  { key: "paid", label: "Payment received" },
  { key: "arranging", label: "Arrangements in progress" },
  { key: "travel_confirmed", label: "Travel confirmed" },
  { key: "completed", label: "Trip completed" },
] as const;
export type UmrahTimelineKey = (typeof UMRAH_CUSTOMER_TIMELINE)[number]["key"];

/** Where a request sits on the customer timeline. */
export function umrahTimelineKey(input: {
  requestStatus: string;
  formationStatus?: string | null;
  fulfillmentStage?: string | null;
}): UmrahTimelineKey {
  const stage = input.fulfillmentStage ?? null;
  if (stage === "completed") return "completed";
  if (stage === "travel_confirmed" || stage === "documents_ready") return "travel_confirmed";
  if (input.requestStatus === "paid") return "arranging";
  if (input.requestStatus === "payment_due") return "payment_due";
  if (input.formationStatus === "forming" || input.formationStatus === "activation_pending") return "forming";
  return "requested";
}

/** Inclusive calendar days between two ISO dates. */
export function umrahInclusiveDays(departureDate: string, returnDate: string): number {
  const a = Date.parse(`${departureDate}T00:00:00Z`);
  const b = Date.parse(`${returnDate}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) throw new Error("Enter valid dates.");
  return Math.round((b - a) / 86_400_000) + 1;
}

/** Joinable = discoverable and accepting requests right now. */
export function umrahDepartureJoinable(d: {
  formation_status: string;
  formation_closes_at: string | null;
  replacement_sales_open: boolean;
  payment_window_hours: number;
  payment_cutoff_at: string | null;
  total_seats: number;
  booked_seats: number;
  offline_seats: number;
  status?: string;
}, now = Date.now()): boolean {
  if (d.status && d.status !== "open") return false;
  if (d.total_seats - d.booked_seats - d.offline_seats <= 0) return false;
  if (d.formation_status === "forming") return !!d.formation_closes_at && Date.parse(d.formation_closes_at) > now;
  if (d.formation_status === "payment_open" && d.replacement_sales_open && d.payment_cutoff_at) {
    return now + d.payment_window_hours * 3_600_000 <= Date.parse(d.payment_cutoff_at);
  }
  return false;
}

/** Public label for a discoverable but non-joinable group. */
export function umrahDepartureStateLabel(formationStatus: string): string | null {
  if (formationStatus === "activation_pending") return "Group full";
  if (formationStatus === "payment_open") return "Payment in progress";
  if (formationStatus === "ready") return "All places paid";
  return null;
}

const EVENT_LABELS: Record<string, string> = {
  case_created: "Booking paid; fulfillment opened",
  assigned: "Setter assigned",
  reassigned: "Setter reassigned",
  accepted: "Assignment accepted",
  item_saved: "Service updated",
  item_removed: "Service removed",
  evidence_added: "File added",
  evidence_removed: "File removed",
  submitted: "Submitted for review",
  changes_requested: "Changes requested",
  approved: "Approved; travel confirmed",
  exception_reported: "Issue reported",
  exception_resolved: "Issue resolved",
  cancelled: "Booking cancelled",
  payable_submitted: "Payable submitted",
  payable_withdrawn: "Payable withdrawn",
  payable_approved: "Payable approved",
  payable_rejected: "Payable rejected",
  payable_settled: "Payable settled",
};

/** One line for a fulfillment event row. */
export function umrahCaseEventText(type: string, summary: unknown): string {
  const base = EVENT_LABELS[type] ?? type.replace(/_/g, " ");
  const s = summary && typeof summary === "object" ? (summary as Record<string, unknown>) : {};
  const detail =
    typeof s.note === "string" ? s.note
    : typeof s.summary === "string" ? s.summary
    : typeof s.kind === "string" && typeof s.status === "string" ? `${ITEM_KIND_LABELS[s.kind as ItemKind] ?? s.kind}: ${ITEM_STATUS_LABELS[s.status as ItemStatus] ?? s.status}`
    : typeof s.docType === "string" ? (EVIDENCE_DOC_LABELS[s.docType as EvidenceDocType] ?? s.docType)
    : typeof s.amount !== "undefined" && typeof s.currency === "string" ? `${s.currency} ${Number(s.amount).toFixed(2)}`
    : null;
  return detail ? `${base} · ${detail}` : base;
}
