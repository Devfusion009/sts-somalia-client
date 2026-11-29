import { DataTable, LoadingShell, Pager } from "@/components/dashboard/admin-skeletons";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function RefundsLoading() {
  return <LoadingShell label="refunds">
    <PageHeader title="Refunds" actions={<Skeleton className="h-9 w-36 rounded-full" />} />
    <DataTable headers={["Requested", "Order", "Reason", "Amount", "Status", "Notes"]} rows={6} />
    <Pager />
  </LoadingShell>;
}
