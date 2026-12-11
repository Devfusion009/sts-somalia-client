import { PoolRequestService } from "./services/pool-request.service";
import { CatalogV2AdminService } from "./services/catalog-v2-admin.service";
import { FulfillmentService } from "./services/fulfillment.service";
import { StaffRolesService } from "./services/staff-roles.service";
import {
  submitPoolRequestSchema,
  configurePoolSchema,
  confirmPoolSchema,
  amendmentRefSchema,
  assignSetterSchema,
  caseQueueFilterSchema,
  caseRefSchema,
  caseRevisionSchema,
  decidePayableSchema,
  deleteItemSchema,
  departureAudienceSchema,
  documentIdSchema,
  exceptionSchema,
  flightPlanSchema,
  grantStaffRoleSchema,
  hotelDetailsSchema,
  mediaCommitSchema,
  mediaRefSchema,
  mediaSignSchema,
  payableFilterSchema,
  payableRefSchema,
  proposeAmendmentSchema,
  publishDepartureSchema,
  requestChangesSchema,
  respondAmendmentSchema,
  revokeStaffRoleSchema,
  saveItemSchema,
  settlePayableSchema,
  submitPayableSchema,
  submitPoolRequestV2Schema,
  transferSchema,
} from "@sts/shared-types";
import { z } from "zod";
import {
  adminCancelBookingSchema,
  advanceDepartureSchema,
  advanceStageSchema,
  bookingRefSchema,
  cancelDepartureSchema,
  createGroupBookingSchema,
  departureRefSchema,
  departuresOverviewSchema,
  departureUpsertSchema,
  documentRefSchema,
  imagePathSchema,
  imageSignSchema,
  itineraryDaySchema,
  orderResultSchema,
  packageAgenciesSchema,
  packageCardSchema,
  packageChildRefSchema,
  packageDetailSchema,
  packageDetailsSchema,
  packageHotelSchema,
  packagePricingSchema,
  packageRefSchema,
  packageUpsertSchema,
  reviewDocumentSchema,
  requestRefSchema,
  roomAssignSchema,
  roomCreateSchema,
  roomOccupantSchema,
  roomRefSchema,
  segmentRefSchema,
  segmentUpsertSchema,
  umrahBookingsFilterSchema,
  updatePilgrimSchema,
} from "@sts/shared-types";
import { router, publicProcedure, protectedProcedure, protectedAdminProcedure } from "../../trpc/trpc";
import { UmrahCatalogService } from "./services/umrah-catalog.service";
import { GroupBookingService } from "./services/group-booking.service";
import { PilgrimService } from "./services/pilgrim.service";
import { PackageAdminService } from "./services/package-admin.service";
import { DepartureAdminService } from "./services/departure-admin.service";
import { FulfillmentAdminService } from "./services/fulfillment-admin.service";


/** Transport only: input DTO -> service -> output DTO. Identity always comes from ctx.user. */
export const umrahRouter = router({
  // ---- public catalog ----
  featured: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(24).default(4) }))
    .output(z.array(packageCardSchema))
    .query(async ({ ctx, input }) => (await ctx.resolve(UmrahCatalogService)).featuredPackages(input.limit)),

  assignedPackages: protectedProcedure.output(z.array(packageCardSchema)).query(async ({ ctx }) => (await ctx.resolve(UmrahCatalogService)).assignedPackages()),

  packages: publicProcedure
    .output(z.array(packageCardSchema))
    .query(async ({ ctx }) => (await ctx.resolve(UmrahCatalogService)).allPackages()),

  packageBySlug: publicProcedure
    .input(z.object({ slug: z.string().min(1) }))
    .output(packageDetailSchema.nullable())
    .query(async ({ ctx, input }) => (await ctx.resolve(UmrahCatalogService)).packageBySlug(input.slug)),

  /** A published offer; RLS limits agency-only offers to eligible agency members. */
  offer: publicProcedure.input(z.object({ versionId: z.string().uuid() })).query(async ({ ctx, input }) => (await ctx.resolve(UmrahCatalogService)).offer(input.versionId)),
  operations: publicProcedure.query(async ({ ctx }) => (await ctx.resolve(UmrahCatalogService)).operations()),

  poolRequests: router({
    enabled: protectedAdminProcedure.query(async ({ctx}) => (await ctx.resolve(PoolRequestService)).enabled()),
    openReplacements: protectedAdminProcedure.input(departureRefSchema).mutation(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).openReplacements(input.departureId)),
    confirm: protectedAdminProcedure.input(confirmPoolSchema).mutation(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).confirm(input.departureId, input.departureDate)),
    delivery: protectedAdminProcedure.input(departureRefSchema).query(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).delivery(input.departureId)),
    resend: protectedAdminProcedure.input(z.object({jobId:z.string().uuid()})).mutation(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).resend(input.jobId)),
    submit: protectedProcedure.input(submitPoolRequestSchema).mutation(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).submit(input)),
    submitV2: protectedProcedure.input(submitPoolRequestV2Schema).mutation(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).submitV2(input)),
    contexts: protectedProcedure.query(async ({ctx}) => (await ctx.resolve(PoolRequestService)).bookingContexts(ctx.user.id)),
    offer: protectedProcedure.input(requestRefSchema).query(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).offer(input.requestId)),
    respondAmendment: protectedProcedure.input(respondAmendmentSchema).mutation(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).respondAmendment(input.amendmentId, input.requestId, input.accept)),
    list: protectedProcedure.query(async ({ctx}) => (await ctx.resolve(PoolRequestService)).list()),
    get: protectedProcedure.input(requestRefSchema).query(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).get(input.requestId)),
    withdraw: protectedProcedure.input(requestRefSchema).mutation(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).withdraw(input.requestId)),
    configure: protectedAdminProcedure.input(configurePoolSchema).mutation(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).configure(input)),
    departures: protectedAdminProcedure.input(packageRefSchema).query(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).departures(input.packageId)),
    applicants: protectedAdminProcedure.input(departureRefSchema).query(async ({ctx,input}) => (await ctx.resolve(PoolRequestService)).list(input.departureId)),
  }),
  // ---- customer / agent ----
  bookingTravel: protectedProcedure
    .input(bookingRefSchema)
    .query(async ({ ctx, input }) => (await ctx.resolve(UmrahCatalogService)).bookingTravel(input.bookingId)),

  bookingFile: protectedProcedure
    .input(bookingRefSchema)
    .query(async ({ ctx, input }) => (await ctx.resolve(UmrahCatalogService)).bookingFile(input.bookingId)),

  createGroupBooking: protectedProcedure
    .input(createGroupBookingSchema)
    .output(orderResultSchema)
    .mutation(async ({ ctx, input }) => (await ctx.resolve(GroupBookingService)).create(ctx.user.id, input)),

  pilgrims: router({
    update: protectedProcedure
      .input(updatePilgrimSchema)
      .mutation(async ({ ctx, input }) => (await ctx.resolve(PilgrimService)).update(input)),
    deleteDocument: protectedProcedure
      .input(documentRefSchema)
      .mutation(async ({ ctx, input }) => (await ctx.resolve(PilgrimService)).deleteHandIn(input.documentId)),
  }),


  // ---- v2: fulfillment shared by setter, agency and admin (authorised in SQL) ----
  fulfillment: router({
    saveItem: protectedProcedure.input(saveItemSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).saveItem(input.caseId, input.expectedRevision, input.item)),
    deleteItem: protectedProcedure.input(deleteItemSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).deleteItem(input.caseId, input.expectedRevision, input.itemId)),
    removeEvidence: protectedProcedure.input(documentIdSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).removeEvidence(input.documentId)),
    signDocument: protectedProcedure.input(documentIdSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).signDocument(input.documentId)),
    submit: protectedProcedure.input(caseRevisionSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).submit(input.caseId, input.expectedRevision)),
    reportException: protectedProcedure.input(exceptionSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).reportException(input.caseId, input.summary)),
    resolveException: protectedProcedure.input(caseRefSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).resolveException(input.caseId)),
    submitPayable: protectedProcedure.input(submitPayableSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).submitPayable(input)),
    withdrawPayable: protectedProcedure.input(payableRefSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).withdrawPayable(input.payableId)),
  }),

  setter: router({
    me: protectedProcedure.query(async ({ ctx }) => (await ctx.resolve(StaffRolesService)).mine()),
    cases: protectedProcedure.input(caseQueueFilterSchema).query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).list("setter", input)),
    case: protectedProcedure.input(caseRefSchema).query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).get("setter", input.caseId)),
    accept: protectedProcedure.input(caseRevisionSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).accept(input.caseId, input.expectedRevision)),
  }),

  agentFulfillment: router({
    list: protectedProcedure.input(caseQueueFilterSchema).query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).list("agency", input)),
    get: protectedProcedure.input(caseRefSchema).query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).get("agency", input.caseId)),
    approve: protectedProcedure.input(caseRevisionSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).approve(input.caseId, input.expectedRevision)),
    requestChanges: protectedProcedure.input(requestChangesSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).requestChanges(input.caseId, input.expectedRevision, input.note)),
  }),

  // ---- admin ----
  admin: router({
    pools: router({
      structure: protectedAdminProcedure.input(packageRefSchema).query(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).structure(input.packageId)),
      saveFlight: protectedAdminProcedure.input(flightPlanSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).saveFlightPlan(input)),
      deleteFlight: protectedAdminProcedure.input(packageChildRefSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).deleteFlightPlan(input.packageId, input.rowId)),
      saveTransfer: protectedAdminProcedure.input(transferSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).saveTransfer(input)),
      deleteTransfer: protectedAdminProcedure.input(packageChildRefSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).deleteTransfer(input.packageId, input.rowId)),
      saveHotelDetails: protectedAdminProcedure.input(hotelDetailsSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).saveHotelDetails(input)),
      signMedia: protectedAdminProcedure.input(mediaSignSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).signMedia(input.packageId, input.subject, input.subjectId, input.name)),
      commitMedia: protectedAdminProcedure.input(mediaCommitSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).commitMedia(input)),
      removeMedia: protectedAdminProcedure.input(mediaRefSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).removeMedia(input.packageId, input.mediaId)),
      setAudience: protectedAdminProcedure.input(departureAudienceSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).setAudience(input)),
      validatePublication: protectedAdminProcedure.input(departureRefSchema).query(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).blockers(input.departureId)),
      publish: protectedAdminProcedure.input(publishDepartureSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).publish(input.departureId, input.expectedRevision)),
      version: protectedAdminProcedure.input(z.object({ versionId: z.string().uuid() })).query(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).version(input.versionId)),
      summary: protectedAdminProcedure.input(departureRefSchema).query(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).poolSummary(input.departureId)),
      proposeAmendment: protectedAdminProcedure.input(proposeAmendmentSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).proposeAmendment(input)),
      amendment: protectedAdminProcedure.input(amendmentRefSchema).query(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).amendmentDetail(input.amendmentId)),
      applyAmendment: protectedAdminProcedure.input(amendmentRefSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).applyAmendment(input.amendmentId)),
      withdrawAmendment: protectedAdminProcedure.input(amendmentRefSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).withdrawAmendment(input.amendmentId)),
      monitor: protectedAdminProcedure.query(async ({ ctx }) => (await ctx.resolve(CatalogV2AdminService)).opsMonitor()),
      paymentAlerts: protectedAdminProcedure.query(async ({ ctx }) => (await ctx.resolve(CatalogV2AdminService)).paymentAlerts()),
      resolvePaymentAlert: protectedAdminProcedure.input(z.object({ eventId: z.string().uuid() })).mutation(async ({ ctx, input }) => (await ctx.resolve(CatalogV2AdminService)).resolvePaymentAlert(input.eventId)),
    }),

    fulfillment: router({
      queue: protectedAdminProcedure.input(caseQueueFilterSchema).query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).list("admin", input)),
      get: protectedAdminProcedure.input(caseRefSchema).query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).get("admin", input.caseId)),
      assign: protectedAdminProcedure.input(assignSetterSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).assign(input.caseIds, input.setterId)),
      approve: protectedAdminProcedure.input(caseRevisionSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).approve(input.caseId, input.expectedRevision)),
      requestChanges: protectedAdminProcedure.input(requestChangesSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).requestChanges(input.caseId, input.expectedRevision, input.note)),
      agencyCases: protectedAdminProcedure.input(caseQueueFilterSchema).query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).list("agency", input)),
    }),

    supplierPayables: router({
      list: protectedAdminProcedure.input(payableFilterSchema).query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).payables(input.status)),
      decide: protectedAdminProcedure.input(decidePayableSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).decidePayable(input.payableId, input.approve, input.note)),
      recordSettlement: protectedAdminProcedure.input(settlePayableSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentService)).settlePayable(input.payableId, input.reference)),
    }),

    staff: router({
      setters: protectedAdminProcedure.query(async ({ ctx }) => (await ctx.resolve(StaffRolesService)).setters()),
      grant: protectedAdminProcedure.input(grantStaffRoleSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(StaffRolesService)).grantByEmail(input.email)),
      revoke: protectedAdminProcedure.input(revokeStaffRoleSchema).mutation(async ({ ctx, input }) => (await ctx.resolve(StaffRolesService)).revoke(input.roleId, input.reason)),
    }),
    packages: router({
      list: protectedAdminProcedure.query(async ({ ctx }) => (await ctx.resolve(PackageAdminService)).list()),
      get: protectedAdminProcedure
        .input(packageRefSchema)
        .query(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).get(input.packageId)),
      upsert: protectedAdminProcedure
        .input(packageUpsertSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).upsert(input)),
      updateDetails: protectedAdminProcedure
        .input(packageDetailsSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).updateDetails(input)),
      signImage: protectedAdminProcedure
        .input(imageSignSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).signImage(input.packageId, input.name)),
      commitImage: protectedAdminProcedure
        .input(imagePathSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).commitImage(input.packageId, input.path)),
      removeImage: protectedAdminProcedure
        .input(imagePathSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).removeImage(input.packageId, input.path)),
      setCover: protectedAdminProcedure
        .input(imagePathSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).setCover(input.packageId, input.path)),
      saveHotel: protectedAdminProcedure
        .input(packageHotelSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).saveHotel(input)),
      deleteHotel: protectedAdminProcedure
        .input(packageChildRefSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).deleteHotel(input.packageId, input.rowId)),
      saveDay: protectedAdminProcedure
        .input(itineraryDaySchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).saveItineraryDay(input)),
      deleteDay: protectedAdminProcedure
        .input(packageChildRefSchema)
        .mutation(async ({ ctx, input }) =>
          (await ctx.resolve(PackageAdminService)).deleteItineraryDay(input.packageId, input.rowId)
        ),
      savePricing: protectedAdminProcedure
        .input(packagePricingSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).savePricing(input)),
      deletePricing: protectedAdminProcedure
        .input(packageChildRefSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).deletePricing(input.packageId, input.rowId)),
      setAgencies: protectedAdminProcedure
        .input(packageAgenciesSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).setAgencies(input.packageId, input.agencyIds)),
      saveDeparture: protectedAdminProcedure
        .input(departureUpsertSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).saveDeparture(input)),
      deleteDeparture: protectedAdminProcedure
        .input(departureRefSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(PackageAdminService)).deleteDeparture(input.departureId)),
    }),

    departures: router({
      overview: protectedAdminProcedure
        .input(departuresOverviewSchema)
        .query(async ({ ctx, input }) => (await ctx.resolve(DepartureAdminService)).overview(input.from)),
      detail: protectedAdminProcedure
        .input(departureRefSchema)
        .query(async ({ ctx, input }) => (await ctx.resolve(DepartureAdminService)).detail(input.departureId)),
      releaseUnpaid: protectedAdminProcedure.mutation(async ({ ctx }) => (await ctx.resolve(DepartureAdminService)).releaseUnpaid()),
      cancel: protectedAdminProcedure
        .input(cancelDepartureSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(DepartureAdminService)).cancel(input.departureId, input.reason)),
      advance: protectedAdminProcedure
        .input(advanceDepartureSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(DepartureAdminService)).advance(input.departureId, input.stage)),
      createRoom: protectedAdminProcedure
        .input(roomCreateSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(DepartureAdminService)).createRoom(input)),
      deleteRoom: protectedAdminProcedure
        .input(roomRefSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(DepartureAdminService)).deleteRoom(input.roomId)),
      assign: protectedAdminProcedure
        .input(roomAssignSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(DepartureAdminService)).assign(input.roomId, input.target)),
      removeOccupant: protectedAdminProcedure
        .input(roomOccupantSchema)
        .mutation(async ({ ctx, input }) =>
          (await ctx.resolve(DepartureAdminService)).removeOccupant(input.roomId, input.pilgrimId)
        ),
    }),

    bookings: router({
      list: protectedAdminProcedure
        .input(umrahBookingsFilterSchema)
        .query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentAdminService)).list(input)),
      filterOptions: protectedAdminProcedure.query(async ({ ctx }) => (await ctx.resolve(FulfillmentAdminService)).filterOptions()),
      detail: protectedAdminProcedure
        .input(bookingRefSchema)
        .query(async ({ ctx, input }) => (await ctx.resolve(FulfillmentAdminService)).detail(input.bookingId)),
      advanceStage: protectedAdminProcedure
        .input(advanceStageSchema)
        .mutation(async ({ ctx, input }) =>
          (await ctx.resolve(FulfillmentAdminService)).advanceStage(input.bookingId, input.stage, input.note)
        ),
      deleteDocument: protectedAdminProcedure
        .input(documentRefSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentAdminService)).deleteDocument(input.documentId)),
      cancel: protectedAdminProcedure
        .input(adminCancelBookingSchema)
        .mutation(async ({ ctx, input }) =>
          (await ctx.resolve(FulfillmentAdminService)).cancel(input.bookingId, input.reason, input.refundAmount)
        ),
      reviewDocument: protectedAdminProcedure
        .input(reviewDocumentSchema)
        .mutation(async ({ ctx, input }) =>
          (await ctx.resolve(FulfillmentAdminService)).reviewDocument(input.documentId, input.decision, input.note)
        ),
      saveSegment: protectedAdminProcedure
        .input(segmentUpsertSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentAdminService)).saveSegment(ctx.user.id, input)),
      deleteSegment: protectedAdminProcedure
        .input(segmentRefSchema)
        .mutation(async ({ ctx, input }) => (await ctx.resolve(FulfillmentAdminService)).deleteSegment(input.segmentId)),
    }),
  }),
});
