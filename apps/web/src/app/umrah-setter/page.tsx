import type { Metadata } from "next";
import { getServerTrpc } from "@/lib/trpc/server";
import { PageHeader } from "@/components/ui/page-header";
import { CaseList, CaseStatusChips, parseCaseStatus, type CaseListRow } from "@/modules/umrah/components/v2/case-list";

export const metadata: Metadata = { title: "Assigned bookings" };

const STATUSES = ["assigned", "in_progress", "changes_requested", "submitted_for_review", "blocked", "approved"] as const;

export default async function SetterHomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const status = parseCaseStatus(params.status);
  const cursor = typeof params.cursor === "string" ? params.cursor : undefined;
  const trpc = await getServerTrpc({ timeoutMs: 15000 });
  const list = await trpc.umrah.setter.cases.query({ status, cursor, limit: 25 });
  const nextHref = list.nextCursor ? `/umrah-setter?${status ? `status=${status}&` : ""}cursor=${encodeURIComponent(list.nextCursor)}` : null;
  return (
    <div className="space-y-6">
      <PageHeader title="Assigned bookings" />
      <CaseStatusChips basePath="/umrah-setter" active={status} statuses={STATUSES} />
      <CaseList rows={list.cases as unknown as CaseListRow[]} basePath="/umrah-setter/cases" nextHref={nextHref} />
    </div>
  );
}
