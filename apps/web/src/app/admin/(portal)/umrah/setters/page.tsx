import type { Metadata } from "next";
import { UserCog } from "lucide-react";
import { getServerTrpc } from "@/lib/trpc/server";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Empty, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GrantSetterDialog, RevokeSetterButton } from "./setter-forms";

export const metadata: Metadata = { title: "Umrah setters" };

export default async function SettersPage() {
  const trpc = await getServerTrpc({ timeoutMs: 15000 });
  const rows = await trpc.umrah.admin.staff.setters.query();
  return (
    <div className="space-y-6">
      <PageHeader title="Umrah setters" back={{ href: "/admin/umrah/fulfillment", label: "Fulfillment" }} actions={<GrantSetterDialog />} />
      {rows.length === 0 ? (
        <Empty className="rounded-xl border">
          <EmptyMedia variant="icon">
            <UserCog />
          </EmptyMedia>
          <EmptyTitle>No setters</EmptyTitle>
        </Empty>
      ) : (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead numeric>Open bookings</TableHead>
                <TableHead>Status</TableHead>
                <TableHead numeric>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.profile?.full_name ?? "—"}</TableCell>
                  <TableCell>{r.profile?.email ?? "—"}</TableCell>
                  <TableCell numeric>{r.openCases}</TableCell>
                  <TableCell>
                    <Badge variant={r.status === "active" ? "success" : "neutral"} className="capitalize">
                      {r.status}
                    </Badge>
                  </TableCell>
                  <TableCell numeric>{r.status === "active" ? <RevokeSetterButton roleId={r.id} /> : null}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
