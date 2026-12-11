import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
import { configurePoolSchema, offerSnapshotSchema, poolRequestStatusSchema, type SubmitPoolRequestInput, type SubmitPoolRequestV2Input } from "@sts/shared-types";
import { RlsSupabaseService } from "../../../infra/supabase/rls-supabase.service";
import { throwIfUmrahRpcError } from "../umrah-errors";

const requestSchema = z.object({
  id: z.string(), reference: z.string(), departure_id: z.string(), status: poolRequestStatusSchema,
  num_pilgrims: z.number(), room_sharing: z.number().nullable(), special_requests: z.string(),
  currency: z.string(), total: z.coerce.number(), unit_price: z.coerce.number(),
  agency_id: z.string().nullable(), agency_customer_id: z.string().nullable(),
  booking_id: z.string().nullable(), order_id: z.string().nullable(), payment_due_at: z.string().nullable(), created_at: z.string(),
  quote_snapshot: z.object({ packageName: z.string(), departureDate: z.string(), returnDate: z.string(), terms: z.string() }),
  closed_reason: z.string().nullable(),
  channel: z.enum(["direct", "agency"]).nullable().optional(),
  fulfillment_owner_type: z.enum(["sts", "agency"]).nullable().optional(),
  package_version_id: z.string().nullable().optional(),
  current_version_id: z.string().nullable().optional(),
  customer: z.object({ full_name: z.string().nullable(), email: z.string().nullable() }).nullable().optional(),
  agency: z.object({ name: z.string() }).nullable().optional(),
});
const departureSchema = z.object({
  id: z.string(), departure_date: z.string(), return_date: z.string(), total_seats: z.number(), booked_seats: z.number(),
  booking_mode: z.enum(["immediate_payment", "request_then_pay"]), formation_status: z.string(),
  formation_closes_at: z.string().nullable(), payment_cutoff_at: z.string().nullable(), payment_window_hours: z.number(),
  request_terms: z.string().nullable(), activation_error: z.string().nullable(), replacement_sales_open: z.boolean(),
  offer_model: z.enum(["legacy", "versioned"]).default("legacy"), version_id: z.string().nullable().default(null),
  confirmation_deadline: z.string().nullable().default(null),
});
export type UmrahPoolRequestView = z.infer<typeof requestSchema>;
export type UmrahPoolDepartureView = z.infer<typeof departureSchema>;

@Injectable()
export class PoolRequestService {
  constructor(private readonly rls: RlsSupabaseService) {}
  async enabled(): Promise<boolean> {
    const {data,error}=await this.rls.get().from("platform_settings").select("value").eq("key","umrah_request_pools_enabled").maybeSingle();
    if(error) throw new BadRequestException("Pool settings could not be loaded.");
    return data?.value === true;
  }
  async submit(input: SubmitPoolRequestInput): Promise<{ id: string; reference: string }[]> {
    const { data, error } = await this.rls.get().rpc("submit_umrah_pool_requests", {
      p_departure_id: input.departureId, p_key: input.idempotencyKey, p_parties: input.parties, p_terms_accepted: input.termsAccepted,
    });
    if (error) throw new BadRequestException(error.message);
    return z.array(z.object({ id: z.string(), reference: z.string() })).parse(data);
  }
  /** Explicit booking context; the database validates membership, eligibility and version. */
  async submitV2(input: SubmitPoolRequestV2Input): Promise<{ id: string; reference: string }[]> {
    const { data, error } = await this.rls.get().rpc("submit_umrah_pool_requests_v2", {
      p_departure_id: input.departureId, p_key: input.idempotencyKey, p_parties: input.parties, p_terms_accepted: input.termsAccepted,
      p_context: input.context, p_agency_id: input.agencyId ?? null, p_version_id: input.versionId ?? null,
    });
    throwIfUmrahRpcError(error, "The request could not be submitted.");
    return z.array(z.object({ id: z.string(), reference: z.string() })).parse(data);
  }

  /** Agencies the signed-in user may book for, for the booking-context choice. */
  async bookingContexts(userId: string) {
    const { data, error } = await this.rls.get().from("agency_members").select("agency_id, role_in_agency, agency:agencies(name, status)")
      .eq("profile_id", userId).eq("status", "active").in("role_in_agency", ["owner", "admin", "booking_staff"]);
    if (error) throw new BadRequestException("Agencies could not be loaded.");
    return (data ?? []).map((m) => {
      const agency = (Array.isArray(m.agency) ? m.agency[0] : m.agency) as { name: string; status: string } | null;
      return { agencyId: m.agency_id as string, name: agency?.name ?? "", active: agency?.status === "active" };
    }).filter((a) => a.active);
  }

  /** The offer this request accepted, the current offer after amendments, and any open amendment. */
  async offer(requestId: string) {
    const db = this.rls.get();
    const { data: r, error } = await db.from("umrah_pool_requests").select("id, package_version_id, current_version_id, booking_id, departure_id").eq("id", requestId).maybeSingle();
    if (error || !r) throw new NotFoundException("Request not found.");
    const ids = [r.package_version_id, r.current_version_id].filter((v): v is string => !!v);
    const { data: versions, error: vError } = ids.length
      ? await db.from("umrah_package_versions").select("id, version_no, published_at, snapshot").in("id", ids)
      : { data: [], error: null };
    if (vError) throw new BadRequestException("The offer could not be loaded.");
    const find = (id: string | null) => {
      const v = (versions ?? []).find((x) => x.id === id);
      return v ? { id: v.id as string, versionNo: v.version_no as number, publishedAt: v.published_at as string, snapshot: offerSnapshotSchema.parse(v.snapshot) } : null;
    };
    const { data: amendments, error: aError } = await db.from("umrah_offer_amendments")
      .select("id, status, reason, old_schedule, new_schedule, acceptance_deadline, created_at, umrah_offer_amendment_responses(request_id, decision, decided_at)")
      .contains("affected_request_ids", [requestId]).order("created_at", { ascending: false });
    if (aError) throw new BadRequestException("Offer changes could not be loaded.");
    let stage: string | null = null;
    if (r.booking_id) {
      const { data: b } = await db.from("umrah_bookings").select("fulfillment_stage").eq("id", r.booking_id).maybeSingle();
      stage = (b?.fulfillment_stage as string | undefined) ?? null;
    }
    const { data: dep } = await db.from("umrah_package_departures").select("formation_status").eq("id", r.departure_id).maybeSingle();
    return {
      accepted: find(r.package_version_id as string | null),
      current: find(r.current_version_id as string | null),
      fulfillmentStage: stage,
      formationStatus: (dep?.formation_status as string | undefined) ?? null,
      amendments: (amendments ?? []).map((a) => ({
        ...a,
        response: ((a.umrah_offer_amendment_responses as { request_id: string; decision: string; decided_at: string }[] | null) ?? []).find((x) => x.request_id === requestId) ?? null,
      })),
    };
  }

  async respondAmendment(amendmentId: string, requestId: string, accept: boolean) {
    const { error } = await this.rls.get().rpc("respond_umrah_amendment", { p_amendment: amendmentId, p_request: requestId, p_accept: accept });
    throwIfUmrahRpcError(error, "Your response could not be saved.");
  }

  async list(departureId?: string): Promise<UmrahPoolRequestView[]> {
    const rows: UmrahPoolRequestView[] = [];
    // Read every page: PostgREST's response limit must not hide applicants or alter capacity totals.
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      let query = this.rls.get().from("umrah_pool_requests").select("*, customer:profiles!umrah_pool_requests_customer_id_fkey(full_name,email), agency:agencies!umrah_pool_requests_agency_id_fkey(name)")
        .order("created_at", { ascending: false }).order("id").range(offset, offset + pageSize - 1);
      if (departureId) query = query.eq("departure_id", departureId);
      const { data, error } = await query;
      if (error) throw new BadRequestException("Umrah requests could not be loaded.");
      const page = requestSchema.array().parse(data);
      rows.push(...page);
      if (page.length < pageSize) return rows;
    }
  }

  async get(requestId: string) {
    const { data, error } = await this.rls.get().from("umrah_pool_requests").select("*, customer:profiles!umrah_pool_requests_customer_id_fkey(full_name,email), agency:agencies!umrah_pool_requests_agency_id_fkey(name)").eq("id", requestId).maybeSingle();
    if (error || !data) throw new NotFoundException("Request not found.");
    const request = requestSchema.parse(data);
    const travelers = await this.rls.get().from("umrah_pool_request_travelers").select("id,full_name,gender").eq("request_id", requestId);
    if (travelers.error) throw new BadRequestException("Travelers could not be loaded.");
    const payments = request.order_id ? await this.rls.get().from("payments").select("id,status").eq("order_id",request.order_id) : {data:[],error:null};
    if(payments.error) throw new BadRequestException("Payment status could not be loaded.");
    const pendingIds = payments.data?.filter(p => p.status === "requires_action").map(p => p.id) ?? [];
    const proofs = pendingIds.length ? await this.rls.get().from("payment_proofs").select("status").in("payment_id",pendingIds).eq("status","submitted").limit(1) : {data:[],error:null};
    if(proofs.error) throw new BadRequestException("Payment proof status could not be loaded.");
    const paymentReview = (proofs.data?.length ?? 0) > 0;
    const paymentInstructions = pendingIds.length > 0 && !paymentReview;
    const paymentProcessing = payments.data?.some(p => p.status === "processing") ?? false;
    const canPay = request.status === "payment_due" && !!request.payment_due_at && Date.parse(request.payment_due_at)>Date.now() && !paymentReview && !paymentProcessing;
    return { ...request, canPay, paymentReview, paymentInstructions, paymentProcessing, travelers: z.array(z.object({ id: z.string(), full_name: z.string(), gender: z.string() })).parse(travelers.data) };
  }
  async withdraw(requestId: string) {
    const { error } = await this.rls.get().rpc("withdraw_umrah_pool_request", { p_request_id: requestId });
    if (error) throw new BadRequestException(error.message);
  }
  async configure(input: z.infer<typeof configurePoolSchema>) {
    const { error } = await this.rls.get().rpc("configure_umrah_request_pool", {
      p_departure_id: input.departureId, p_closes_at: input.formationClosesAt, p_cutoff_at: input.paymentCutoffAt,
      p_window: input.paymentWindowHours, p_terms: input.terms,
    });
    if (error) throw new BadRequestException(error.message);
  }
  async openReplacements(departureId: string) {
    const { error } = await this.rls.get().rpc("open_umrah_pool_replacements", { p_departure: departureId });
    if (error) throw new BadRequestException(error.message);
  }
  async confirm(departureId: string, departureDate?: string) {
    const { data, error } = await this.rls.get().rpc("admin_confirm_umrah_pool", { p_departure: departureId, ...(departureDate ? { p_departure_date: departureDate } : {}) });
    if (error) throw new BadRequestException(error.message);
    return { confirmed: Number(data) };
  }
  async resend(jobId: string) {
    const { error } = await this.rls.get().rpc("resend_umrah_pool_email", { p_id: jobId });
    if (error) throw new BadRequestException(error.message);
  }
  async delivery(departureId: string) {
    const {data,error} = await this.rls.get().from("umrah_pool_email_jobs").select("id,kind,status,attempts,last_error,request:umrah_pool_requests!inner(reference,departure_id)").eq("request.departure_id",departureId).order("created_at",{ascending:false}).limit(200);
    if (error) throw new BadRequestException("Notification delivery could not be loaded.");
    return z.array(z.object({id:z.string(),kind:z.string(),status:z.string(),attempts:z.number(),last_error:z.string().nullable(),request:z.object({reference:z.string(),departure_id:z.string()})})).parse(data);
  }
  async departures(packageId: string): Promise<UmrahPoolDepartureView[]> {
    const { data, error } = await this.rls.get().from("umrah_package_departures").select("*").eq("package_id", packageId).order("departure_date");
    if (error) throw new BadRequestException("Pool configuration could not be loaded.");
    return departureSchema.array().parse(data);
  }
}
