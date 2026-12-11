import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import {
  EVIDENCE_DOC_TYPES,
  offerSnapshotSchema,
  readinessBlockerSchema,
  type CaseQueueFilter,
  type FulfillmentItemInput,
} from "@sts/shared-types";
import { RlsSupabaseService } from "../../../infra/supabase/rls-supabase.service";
import { throwIfDbError } from "../../../common/errors/db-error";
import { throwIfUmrahRpcError } from "../umrah-errors";
import { assertDocumentFile, safeFileName, type UploadedFile } from "./pilgrim.service";

const DOCUMENTS_BUCKET = "umrah-documents";
/** Sensitive files: short-lived links so revocation takes effect quickly. */
const SIGNED_URL_SECONDS = 300;

export type CaseScope = "admin" | "setter" | "agency";

const CASE_LIST_SELECT = `id, booking_id, departure_id, owner_type, agency_id, status, revision, due_at, exception_open, blocker_summary, created_at, updated_at,
  submitted_at, approved_at,
  booking:umrah_bookings!umrah_fulfillment_cases_booking_id_fkey(id, num_pilgrims, room_sharing, channel, status, fulfillment_stage,
    package:umrah_packages(name), departure:umrah_package_departures(departure_date, return_date)),
  agency:agencies(name),
  assignment:umrah_setter_assignments(setter_id, accepted_at, ended_at, assigned_at, setter:profiles!umrah_setter_assignments_setter_id_fkey(full_name, email))`;

function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

/** cursor = "<created_at>|<id>" of the last row on the previous page. */
function decodeCursor(cursor?: string) {
  if (!cursor) return null;
  const [createdAt, id] = cursor.split("|");
  if (!createdAt || !id || !/^[0-9a-f-]{36}$/.test(id) || !Number.isFinite(Date.parse(createdAt))) throw new BadRequestException("Invalid page.");
  return { createdAt, id };
}

/**
 * Fulfillment for v2 Umrah bookings. Authorisation lives in the database
 * (RLS + security-definer commands); every call runs as the signed-in user.
 * Scope only picks which narrow view is returned.
 */
@Injectable()
export class FulfillmentService {
  constructor(private readonly rls: RlsSupabaseService) {}

  private db() {
    return this.rls.get();
  }

  // ---- lists ----

  async list(scope: CaseScope, filter: CaseQueueFilter) {
    let query = this.db()
      .from("umrah_fulfillment_cases")
      .select(CASE_LIST_SELECT)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(filter.limit + 1);
    if (scope === "admin") query = query.eq("owner_type", "sts");
    if (scope === "setter") query = query.eq("owner_type", "sts");
    if (scope === "agency") query = query.eq("owner_type", "agency");
    if (filter.status) query = query.eq("status", filter.status);
    if (filter.departureId) query = query.eq("departure_id", filter.departureId);
    const after = decodeCursor(filter.cursor);
    if (after) query = query.or(`created_at.gt.${after.createdAt},and(created_at.eq.${after.createdAt},id.gt.${after.id})`);
    const { data, error } = await query;
    throwIfDbError(error, "Fulfillment work could not be loaded.");
    const rows = (data ?? []).map((row) => {
      const booking = one(row.booking as unknown);
      const assignments = (row.assignment as unknown as { setter_id: string; accepted_at: string | null; ended_at: string | null; assigned_at: string; setter: unknown }[]) ?? [];
      const active = assignments.find((a) => !a.ended_at) ?? null;
      return {
        ...row,
        booking: booking as {
          id: string;
          num_pilgrims: number;
          room_sharing: number | null;
          channel: string | null;
          status: string;
          fulfillment_stage: string;
          package: { name: string } | null;
          departure: { departure_date: string; return_date: string } | null;
        } | null,
        agency: one(row.agency as unknown) as { name: string } | null,
        assignment: active
          ? { setterId: active.setter_id, acceptedAt: active.accepted_at, assignedAt: active.assigned_at, setter: one(active.setter) as { full_name: string | null; email: string | null } | null }
          : null,
      };
    });
    const filtered = filter.setterId ? rows.filter((r) => r.assignment?.setterId === filter.setterId) : rows;
    const page = filtered.slice(0, filter.limit);
    const last = rows.length > filter.limit ? rows[filter.limit - 1] : null;
    const references = await this.references(page.map((r) => r.booking_id as string));
    return {
      cases: page.map((r) => ({ ...r, reference: references.get(r.booking_id as string) ?? null })),
      nextCursor: last ? `${last.created_at}|${last.id}` : null,
    };
  }

  private async references(bookingIds: string[]) {
    const map = new Map<string, string>();
    if (!bookingIds.length) return map;
    const { data } = await this.db().rpc("umrah_case_references", { p_booking_ids: bookingIds });
    for (const r of (data ?? []) as { booking_id: string; reference: string }[]) map.set(r.booking_id, r.reference);
    return map;
  }

  // ---- detail ----

  async get(scope: CaseScope, caseId: string) {
    const db = this.db();
    const { data: c, error } = await db.from("umrah_fulfillment_cases").select("*, agency:agencies(name)").eq("id", caseId).maybeSingle();
    throwIfDbError(error, "The case could not be loaded.");
    if (!c) throw new NotFoundException("Case not found.");
    const bookingId = c.booking_id as string;
    const [booking, items, coverage, pilgrims, documents, version, events, payables, assignment, readiness, perms, reference] = await Promise.all([
      db
        .from("umrah_bookings")
        .select("id, num_pilgrims, room_sharing, special_requests, channel, status, fulfillment_stage, agency_id, package:umrah_packages(name, slug), departure:umrah_package_departures(departure_date, return_date)")
        .eq("id", bookingId)
        .maybeSingle(),
      db.from("umrah_fulfillment_items").select("*").eq("case_id", caseId).order("created_at"),
      db.from("umrah_fulfillment_item_pilgrims").select("item_id, pilgrim_id, ticket_number, room_label").eq("booking_id", bookingId),
      db.from("umrah_pilgrims").select("id, full_name, gender, date_of_birth, nationality, passport_number, passport_expiry").eq("booking_id", bookingId).order("full_name"),
      db
        .from("umrah_booking_documents")
        .select("id, pilgrim_id, doc_type, title, storage_path, file_name, file_size, content_type, created_at, source, review_status, fulfillment_item_id, visibility, released_at")
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: false }),
      db.from("umrah_package_versions").select("id, version_no, published_at, snapshot").eq("id", c.version_id as string).maybeSingle(),
      db.from("umrah_fulfillment_events").select("id, event_type, summary, created_at, actor:profiles!umrah_fulfillment_events_actor_id_fkey(full_name)").eq("case_id", caseId).order("created_at", { ascending: false }).limit(100),
      db.from("umrah_supplier_payables").select("*").eq("case_id", caseId).order("submitted_at", { ascending: false }),
      db
        .from("umrah_setter_assignments")
        .select("id, setter_id, assigned_at, accepted_at, setter:profiles!umrah_setter_assignments_setter_id_fkey(full_name, email)")
        .eq("case_id", caseId)
        .is("ended_at", null)
        .maybeSingle(),
      db.rpc("umrah_case_readiness", { p_case: caseId }),
      Promise.all([db.rpc("can_work_umrah_case", { p_case: caseId }), db.rpc("can_approve_umrah_case", { p_case: caseId }), db.rpc("is_current_umrah_setter", { p_case: caseId })]),
      db.rpc("umrah_case_references", { p_booking_ids: [bookingId] }),
    ]);
    for (const r of [booking, items, coverage, pilgrims, documents, version, events, payables, assignment, reference]) throwIfDbError(r.error, "The case could not be loaded.");
    throwIfUmrahRpcError(readiness.error, "Readiness could not be checked.");
    const b = booking.data;
    if (!b) throw new NotFoundException("Case not found.");

    const coverageByItem = new Map<string, { pilgrimId: string; ticketNumber: string | null; roomLabel: string | null }[]>();
    for (const row of coverage.data ?? []) {
      const list = coverageByItem.get(row.item_id as string) ?? [];
      list.push({ pilgrimId: row.pilgrim_id as string, ticketNumber: row.ticket_number as string | null, roomLabel: row.room_label as string | null });
      coverageByItem.set(row.item_id as string, list);
    }
    const docs = documents.data ?? [];
    const evidence = docs.filter((d) => d.fulfillment_item_id);
    const handedIn = docs.filter((d) => d.source === "customer");

    // Admin sees the commercial order; setters and agencies get the operational view.
    let order: { id: string; order_number: string; status: string; total: number; currency: string } | null = null;
    type Customer = { full_name: string | null; email: string | null; phone: string | null };
    let customer: Customer | null = null;
    if (scope === "admin") {
      const { data: link } = await db
        .from("order_items")
        .select("order:orders(id, order_number, status, total, currency, created_at)")
        .eq("umrah_booking_id", bookingId);
      const orders = (link ?? [])
        .map((l) => one(l.order as unknown) as { id: string; order_number: string; status: string; total: number; currency: string; created_at: string } | null)
        .filter((o): o is NonNullable<typeof o> => !!o)
        .sort((x, y) => y.created_at.localeCompare(x.created_at));
      order = orders[0] ? { ...orders[0], total: Number(orders[0].total) } : null;
      const { data: bk } = await db.from("umrah_bookings").select("customer:profiles!umrah_bookings_customer_id_fkey(full_name, email, phone)").eq("id", bookingId).maybeSingle();
      customer = (one(bk?.customer as unknown) as Customer | null) ?? null;
    }

    const [canWork, canApprove, isSetter] = perms;
    return {
      case: { ...c, agency: one(c.agency as unknown) as { name: string } | null },
      reference: ((reference.data ?? []) as { reference: string }[])[0]?.reference ?? null,
      booking: {
        ...b,
        package: one(b.package as unknown) as { name: string; slug: string } | null,
        departure: one(b.departure as unknown) as { departure_date: string; return_date: string } | null,
      },
      offer: version.data ? { id: version.data.id as string, versionNo: version.data.version_no as number, publishedAt: version.data.published_at as string, snapshot: offerSnapshotSchema.parse(version.data.snapshot) } : null,
      items: (items.data ?? []).map((i) => ({
        ...i,
        cost_amount: i.cost_amount === null ? null : Number(i.cost_amount),
        coverage: coverageByItem.get(i.id as string) ?? [],
        documents: evidence.filter((d) => d.fulfillment_item_id === i.id),
      })),
      pilgrims: pilgrims.data ?? [],
      handedIn,
      events: (events.data ?? []).map((e) => ({ ...e, actor: one(e.actor as unknown) as { full_name: string | null } | null })),
      payables: (payables.data ?? []).map((p) => ({ ...p, amount: Number(p.amount) })),
      assignment: assignment.data ? { ...assignment.data, setter: one(assignment.data.setter as unknown) as { full_name: string | null; email: string | null } | null } : null,
      readiness: z.array(readinessBlockerSchema).parse(readiness.data ?? []),
      permissions: { canWork: canWork.data === true, canApprove: canApprove.data === true, isSetter: isSetter.data === true },
      order,
      customer,
    };
  }

  // ---- commands ----

  async accept(caseId: string, expectedRevision: number) {
    const { error } = await this.db().rpc("setter_accept_umrah_case", { p_case: caseId, p_expected_revision: expectedRevision });
    throwIfUmrahRpcError(error, "The assignment could not be accepted.");
  }

  async assign(caseIds: string[], setterId: string) {
    const { data, error } = await this.db().rpc("admin_assign_umrah_setter", { p_case_ids: caseIds, p_setter: setterId });
    throwIfUmrahRpcError(error, "The assignment could not be saved.");
    return { assigned: Number(data ?? 0) };
  }

  async saveItem(caseId: string, expectedRevision: number, item: FulfillmentItemInput) {
    const { data, error } = await this.db().rpc("save_umrah_fulfillment_item", {
      p_case: caseId,
      p_expected_revision: expectedRevision,
      p_item: item,
    });
    throwIfUmrahRpcError(error, "The service could not be saved.");
    return z.object({ itemId: z.string(), itemRevision: z.number(), caseRevision: z.number() }).parse(data);
  }

  async deleteItem(caseId: string, expectedRevision: number, itemId: string) {
    const { error } = await this.db().rpc("delete_umrah_fulfillment_item", { p_case: caseId, p_expected_revision: expectedRevision, p_item: itemId });
    throwIfUmrahRpcError(error, "The service could not be removed.");
  }

  /**
   * Storage policy and the attach command both authorise the path; the file
   * is removed again if the record cannot be written.
   */
  async uploadEvidence(
    body: { itemId: string; docType: string; title: string; visibility: string; pilgrimId?: string },
    file: UploadedFile | undefined
  ) {
    if (!z.string().uuid().safeParse(body.itemId).success) throw new NotFoundException("Service not found.");
    if (body.pilgrimId && !z.string().uuid().safeParse(body.pilgrimId).success) throw new BadRequestException("Select a pilgrim.");
    if (!(EVIDENCE_DOC_TYPES as readonly string[]).includes(body.docType)) throw new BadRequestException("Choose a document type.");
    if (body.visibility !== "customer" && body.visibility !== "internal") throw new BadRequestException("Choose who can see this file.");
    const checked = assertDocumentFile(file);
    const { data: item, error } = await this.db().from("umrah_fulfillment_items").select("id, booking_id").eq("id", body.itemId).maybeSingle();
    throwIfDbError(error, "The file could not be uploaded.");
    if (!item) throw new NotFoundException("Service not found.");
    const path = `${item.booking_id}/fulfillment/${item.id}/${Date.now()}-${safeFileName(checked.originalname)}`;
    const upload = await this.db().storage.from(DOCUMENTS_BUCKET).upload(path, checked.buffer, { contentType: checked.mimetype });
    if (upload.error) throw new BadRequestException("The file could not be uploaded.");
    const { data, error: attachError } = await this.db().rpc("attach_umrah_fulfillment_evidence", {
      p_item: item.id,
      p_path: path,
      p_file_name: checked.originalname,
      p_size: checked.size,
      p_content_type: checked.mimetype,
      p_doc_type: body.docType,
      p_title: body.title,
      p_visibility: body.docType === "supplier_invoice" ? "internal" : body.visibility,
      p_pilgrim: body.pilgrimId || null,
    });
    if (attachError) {
      await this.db().storage.from(DOCUMENTS_BUCKET).remove([path]);
      throwIfUmrahRpcError(attachError, "The file could not be saved.");
    }
    return { documentId: z.string().parse(data) };
  }

  async removeEvidence(documentId: string) {
    const { data, error } = await this.db().rpc("remove_umrah_fulfillment_evidence", { p_document: documentId });
    throwIfUmrahRpcError(error, "The file could not be removed.");
    const path = z.string().parse(data);
    await this.db().storage.from(DOCUMENTS_BUCKET).remove([path]);
  }

  /** Readable only if RLS lets the caller see the row and the object. */
  async signDocument(documentId: string) {
    const { data: doc, error } = await this.db().from("umrah_booking_documents").select("storage_path, file_name").eq("id", documentId).maybeSingle();
    throwIfDbError(error, "The file could not be opened.");
    if (!doc) throw new NotFoundException("Document not found.");
    const { data } = await this.db().storage.from(DOCUMENTS_BUCKET).createSignedUrl(doc.storage_path as string, SIGNED_URL_SECONDS);
    if (!data?.signedUrl) throw new NotFoundException("Document not found.");
    return { url: data.signedUrl };
  }

  async submit(caseId: string, expectedRevision: number) {
    const { data, error } = await this.db().rpc("submit_umrah_case", { p_case: caseId, p_expected_revision: expectedRevision });
    throwIfUmrahRpcError(error, "The case could not be submitted.");
    return z.object({ submitted: z.boolean(), blockers: z.array(readinessBlockerSchema), caseRevision: z.number().optional() }).parse(data);
  }

  async requestChanges(caseId: string, expectedRevision: number, note: string) {
    const { error } = await this.db().rpc("request_changes_umrah_case", { p_case: caseId, p_expected_revision: expectedRevision, p_note: note });
    throwIfUmrahRpcError(error, "Changes could not be requested.");
  }

  async approve(caseId: string, expectedRevision: number) {
    const { error } = await this.db().rpc("approve_umrah_case", { p_case: caseId, p_expected_revision: expectedRevision });
    throwIfUmrahRpcError(error, "The case could not be approved.");
  }

  async reportException(caseId: string, summary: string) {
    const { error } = await this.db().rpc("report_umrah_case_exception", { p_case: caseId, p_summary: summary });
    throwIfUmrahRpcError(error, "The issue could not be reported.");
  }

  async resolveException(caseId: string) {
    const { error } = await this.db().rpc("resolve_umrah_case_exception", { p_case: caseId });
    throwIfUmrahRpcError(error, "The issue could not be resolved.");
  }

  // ---- payables ----

  async submitPayable(input: {
    itemId: string;
    idempotencyKey: string;
    payeeKind: string;
    payeeName: string;
    amount: number;
    currency: string;
    supplierReference: string;
    invoiceDocumentId?: string;
  }) {
    const { data, error } = await this.db().rpc("submit_umrah_supplier_payable", {
      p_item: input.itemId,
      p_key: input.idempotencyKey,
      p_payee_kind: input.payeeKind,
      p_payee_name: input.payeeName,
      p_amount: input.amount,
      p_currency: input.currency,
      p_reference: input.supplierReference,
      p_invoice_document: input.invoiceDocumentId ?? null,
    });
    throwIfUmrahRpcError(error, "The payable could not be submitted.");
    return { payableId: z.string().parse(data) };
  }

  async withdrawPayable(payableId: string) {
    const { error } = await this.db().rpc("withdraw_umrah_supplier_payable", { p_id: payableId });
    throwIfUmrahRpcError(error, "The payable could not be withdrawn.");
  }

  async payables(status?: string) {
    let query = this.db()
      .from("umrah_supplier_payables")
      .select("*, item:umrah_fulfillment_items(title, kind), case:umrah_fulfillment_cases(id, owner_type, agency:agencies(name))")
      .order("submitted_at", { ascending: false })
      .limit(200);
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    throwIfDbError(error, "Payables could not be loaded.");
    const references = await this.references((data ?? []).map((p) => p.booking_id as string));
    return (data ?? []).map((p) => {
      const c = one(p.case as unknown) as { id: string; owner_type: string; agency: unknown } | null;
      return {
        ...p,
        amount: Number(p.amount),
        item: one(p.item as unknown) as { title: string; kind: string } | null,
        case: c ? { id: c.id, owner_type: c.owner_type, agency: one(c.agency) as { name: string } | null } : null,
        reference: references.get(p.booking_id as string) ?? null,
      };
    });
  }

  async decidePayable(payableId: string, approve: boolean, note?: string) {
    const { error } = await this.db().rpc("admin_decide_umrah_payable", { p_id: payableId, p_approve: approve, p_note: note ?? null });
    throwIfUmrahRpcError(error, "The payable could not be updated.");
  }

  async settlePayable(payableId: string, reference: string) {
    const { error } = await this.db().rpc("admin_record_umrah_payable_settlement", { p_id: payableId, p_reference: reference });
    throwIfUmrahRpcError(error, "The settlement could not be recorded.");
  }
}
