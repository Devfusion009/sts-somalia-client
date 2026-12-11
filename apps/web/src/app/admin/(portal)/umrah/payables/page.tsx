import type { Metadata } from "next";
import { money } from "@/lib/money";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { getServerTrpc } from "@/lib/trpc/server";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Empty, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { FilterChips } from "@/components/dashboard/filter-chips";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PayableDecision, PayableSettlement } from "./payable-forms";

export const metadata: Metadata = { title: "Supplier payables" };

const STATUSES = ["submitted", "approved", "settled", "rejected", "cancelled"] as const;
type Status = (typeof STATUSES)[number];
const VARIANT: Record<Status, "warning" | "info" | "success" | "destructive" | "neutral"> = {
  submitted: "warning",
  approved: "info",
  settled: "success",
  rejected: "destructive",
  cancelled: "neutral",
};

export default async function PayablesPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const raw = (await searchParams).status;
  const status = (STATUSES as readonly string[]).includes(raw ?? "") ? (raw as Status) : "submitted";
  const trpc = await getServerTrpc({ timeoutMs: 15000 });
  const rows = await trpc.umrah.admin.supplierPayables.list.query({ status });

  return (
    <div className="space-y-6">
      <PageHeader title="Supplier payables" back={{ href: "/admin/umrah/fulfillment", label: "Fulfillment" }} />
      <FilterChips
        label="Filter payables"
        active={status}
        items={STATUSES.map((s) => ({ key: s, label: s[0].toUpperCase() + s.slice(1), href: `/admin/umrah/payables?status=${s}` }))}
      />
      {rows.length === 0 ? (
        <Empty className="rounded-xl border">
          <EmptyMedia variant="icon">
            <Wallet />
          </EmptyMedia>
          <EmptyTitle>No payables</EmptyTitle>
        </Empty>
      ) : (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Booking</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Payee</TableHead>
                <TableHead numeric>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead numeric>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id as string}>
                  <TableCell>
                    {p.case ? (
                      <Link href={`/admin/umrah/fulfillment/${p.case.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                        {p.reference ?? "Booking"}
                      </Link>
                    ) : (
                      (p.reference ?? "—")
                    )}
                    <div className="text-xs text-muted-foreground">{p.case?.owner_type === "agency" ? (p.case.agency?.name ?? "Agency") : "STS"}</div>
                  </TableCell>
                  <TableCell>{p.item?.title ?? "—"}</TableCell>
                  <TableCell>
                    {p.payee_name as string}
                    <div className="text-xs text-muted-foreground">Ref {p.supplier_reference as string}</div>
                  </TableCell>
                  <TableCell numeric className="whitespace-nowrap tabular-nums">
                    {money(p.amount, p.currency as string)}
                    {p.over_budget ? <div className="text-xs font-medium text-destructive">Over budget</div> : null}
                  </TableCell>
                  <TableCell>
                    <Badge variant={VARIANT[p.status as Status] ?? "neutral"} className="capitalize">
                      {String(p.status)}
                    </Badge>
                    {p.settlement_reference ? <div className="text-xs text-muted-foreground">Ref {p.settlement_reference as string}</div> : null}
                  </TableCell>
                  <TableCell numeric>
                    {p.status === "submitted" ? <PayableDecision payableId={p.id as string} /> : null}
                    {p.status === "approved" ? <PayableSettlement payableId={p.id as string} /> : null}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
