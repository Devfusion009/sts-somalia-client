import type { Metadata } from "next";
import { getServerTrpc } from "@/lib/trpc/server";
import { PageHeader } from "@/components/ui/page-header";
import { CaseList, CaseStatusChips, parseCaseStatus, type CaseListRow } from "@/modules/umrah/components/v2/case-list";

export const metadata: Metadata = { title: "Umrah fulfillment" };

const STATUSES = ["queued", "in_progress", "submitted_for_review", "changes_requested", "blocked", "approved"] as const;

export default async function AgentFulfillmentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const status = parseCaseStatus(params.status);
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;
  const trpc = await getServerTrpc({ timeoutMs: 15000 });
  const list = await trpc.umrah.agentFulfillment.list.query({ status, cursor, limit: 25 });
  const nextHref = list.nextCursor ? `/agent/umrah/fulfillment?${status ? `status=${status}&` : ""}cursor=${encodeURIComponent(list.nextCursor)}` : null;
  return (
    <div className="space-y-6">
      <PageHeader title="Umrah fulfillment" />
      <CaseStatusChips basePath="/agent/umrah/fulfillment" active={status} statuses={STATUSES} />
      <CaseList rows={list.cases as unknown as CaseListRow[]} basePath="/agent/umrah/fulfillment" nextHref={nextHref} />
    </div>
  );
}
