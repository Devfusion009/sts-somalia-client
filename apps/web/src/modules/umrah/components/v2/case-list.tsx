import Link from "next/link";
import { shortDate } from "@/lib/money";
import { ClipboardList } from "lucide-react";
import { CASE_STATUSES, CASE_STATUS_LABELS, type CaseStatus } from "@sts/shared-types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Empty, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { FilterChips } from "@/components/dashboard/filter-chips";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { caseStatusBadge } from "./case-workspace";
import { AssignForm } from "./case-forms";

export type CaseListRow = {
  id: string;
  status: string;
  reference: string | null;
  exception_open: boolean;
  due_at: string | null;
  owner_type: string;
  booking: { num_pilgrims: number; package: { name: string } | null; departure: { departure_date: string } | null } | null;
  agency: { name: string } | null;
  assignment: { acceptedAt: string | null; setter: { full_name: string | null; email: string | null } | null } | null;
};

export function parseCaseStatus(value: string | string[] | undefined): CaseStatus | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return (CASE_STATUSES as readonly string[]).includes(v ?? "") ? (v as CaseStatus) : undefined;
}

export function CaseStatusChips({ basePath, active, statuses }: { basePath: string; active?: string; statuses: readonly CaseStatus[] }) {
  return (
    <FilterChips
      label="Filter by status"
      active={active ?? "all"}
      items={[{ key: "all", label: "All", href: basePath }, ...statuses.map((s) => ({ key: s, label: CASE_STATUS_LABELS[s], href: `${basePath}${basePath.includes("?") ? "&" : "?"}status=${s}` }))]}
    />
  );
}

/** Fulfillment cases for one portal; `hrefFor` opens a case in that portal. */
export function CaseList({
  rows,
  basePath,
  nextHref,
  showOwner = false,
  setters,
}: {
  rows: CaseListRow[];
  basePath: string;
  nextHref: string | null;
  showOwner?: boolean;
  setters?: { profileId: string; name: string; openCases: number }[];
}) {
  if (!rows.length) {
    return (
      <Empty className="rounded-xl border">
        <EmptyMedia variant="icon">
          <ClipboardList />
        </EmptyMedia>
        <EmptyTitle>No bookings</EmptyTitle>
      </Empty>
    );
  }
  return (
    <Card className="overflow-hidden py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Booking</TableHead>
            <TableHead>Departure</TableHead>
            <TableHead numeric>Pilgrims</TableHead>
            {showOwner ? <TableHead>Owner</TableHead> : null}
            <TableHead>Status</TableHead>
            {setters ? <TableHead>Setter</TableHead> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell>
                <Link href={`${basePath}/${r.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                  {r.reference ?? "Booking"}
                </Link>
                <div className="text-xs text-muted-foreground">{r.booking?.package?.name}</div>
              </TableCell>
              <TableCell className="whitespace-nowrap tabular-nums">{r.booking?.departure?.departure_date ? shortDate(r.booking.departure.departure_date) : "—"}</TableCell>
              <TableCell numeric>{r.booking?.num_pilgrims ?? "—"}</TableCell>
              {showOwner ? <TableCell>{r.owner_type === "agency" ? (r.agency?.name ?? "Agency") : "STS"}</TableCell> : null}
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {caseStatusBadge(r.status)}
                  {r.exception_open ? <span className="text-xs font-medium text-destructive">Issue</span> : null}
                </div>
              </TableCell>
              {setters ? (
                <TableCell>
                  {r.owner_type === "sts" && !["approved", "cancelled"].includes(r.status) ? (
                    <div className="space-y-1">
                      {r.assignment ? (
                        <div className="text-sm">
                          {r.assignment.setter?.full_name ?? r.assignment.setter?.email}
                          {r.assignment.acceptedAt ? null : <span className="text-muted-foreground"> · not accepted</span>}
                        </div>
                      ) : null}
                      <AssignForm caseIds={[r.id]} setters={setters} compact />
                    </div>
                  ) : (
                    (r.assignment?.setter?.full_name ?? "—")
                  )}
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {nextHref ? (
        <div className="flex justify-end border-t p-3">
          <Button size="sm" variant="outline" render={<Link href={nextHref} />}>
            Next page
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
