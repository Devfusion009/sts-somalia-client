import type { Metadata } from "next";
import Link from "next/link";
import { UserCog, Wallet } from "lucide-react";
import { getServerTrpc } from "@/lib/trpc/server";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatRail, StatRailItem } from "@/components/dashboard/stat-rail";
import { CaseList, CaseStatusChips, parseCaseStatus, type CaseListRow } from "@/modules/umrah/components/v2/case-list";
import { ActionButton } from "@/modules/umrah/components/v2/action-forms";
import { resolvePaymentAlert } from "@/modules/umrah/v2-admin-actions";
import { activeSetters } from "./setters";

export const metadata: Metadata = { title: "Umrah fulfillment" };

const STATUSES = ["unassigned", "assigned", "in_progress", "submitted_for_review", "changes_requested", "blocked", "approved"] as const;

export default async function FulfillmentQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const status = parseCaseStatus(params.status);
  const scope = params.scope === "agency" ? "agency" : "sts";
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;
  const trpc = await getServerTrpc({ timeoutMs: 15000 });
  const query = { status, cursor, limit: 25 };
  const [list, monitor, alerts, setters] = await Promise.all([
    scope === "agency" ? trpc.umrah.admin.fulfillment.agencyCases.query(query) : trpc.umrah.admin.fulfillment.queue.query(query),
    trpc.umrah.admin.pools.monitor.query().catch(() => null),
    trpc.umrah.admin.pools.paymentAlerts.query().catch(() => []),
    activeSetters(),
  ]);
  const base = `/admin/umrah/fulfillment${scope === "agency" ? "?scope=agency&" : "?"}`;
  const nextHref = list.nextCursor ? `${base}${status ? `status=${status}&` : ""}cursor=${encodeURIComponent(list.nextCursor)}` : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Umrah fulfillment"
        actions={
          <>
            <Button variant="outline" size="sm" render={<Link href="/admin/umrah/setters" />}>
              <UserCog />
              Setters
            </Button>
            <Button variant="outline" size="sm" render={<Link href="/admin/umrah/payables" />}>
              <Wallet />
              Supplier payables
            </Button>
          </>
        }
      />
      {monitor ? (
        <StatRail>
          <StatRailItem label="Unassigned" value={monitor.unassignedPaidCases} tone={monitor.unassignedPaidCases ? "destructive" : undefined} />
          <StatRailItem label="Not accepted" value={monitor.unacceptedAssignments} />
          <StatRailItem label="Awaiting review" value={monitor.awaitingReview} />
          <StatRailItem label="Open issues" value={monitor.openExceptions} tone={monitor.openExceptions ? "destructive" : undefined} />
          <StatRailItem label="Pools to confirm" value={monitor.poolsAwaitingConfirmation} tone={monitor.confirmationOverdue ? "destructive" : undefined} />
          <StatRailItem label="Payments to review" value={monitor.paymentReviewsOverdue + monitor.reconciliationOpen} />
          <StatRailItem label="Failed emails" value={monitor.emailFailed} tone={monitor.emailFailed ? "destructive" : undefined} />
        </StatRail>
      ) : null}
      {alerts.length ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {alerts.map((a) => {
                const request = (Array.isArray(a.request) ? a.request[0] : a.request) as { reference: string } | null;
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <span>
                      <span className="font-medium">{request?.reference ?? "Request"}</span> · {a.kind === "payment_reconciliation" ? "Payment needs reconciliation" : "Payment review overdue"}
                      {a.last_error ? <span className="text-muted-foreground"> · {a.last_error}</span> : null}
                    </span>
                    <ActionButton action={resolvePaymentAlert} values={{ eventId: a.id }} label="Resolve" />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant={scope === "sts" ? "default" : "outline"} render={<Link href="/admin/umrah/fulfillment" />}>
          Direct bookings
        </Button>
        <Button size="sm" variant={scope === "agency" ? "default" : "outline"} render={<Link href="/admin/umrah/fulfillment?scope=agency" />}>
          Agency bookings
        </Button>
      </div>
      <CaseStatusChips basePath={scope === "agency" ? "/admin/umrah/fulfillment?scope=agency" : "/admin/umrah/fulfillment"} active={status} statuses={STATUSES} />
      <CaseList rows={list.cases as unknown as CaseListRow[]} basePath="/admin/umrah/fulfillment" nextHref={nextHref} showOwner={scope === "agency"} setters={scope === "sts" ? setters : undefined} />
    </div>
  );
}
