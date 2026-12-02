import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { DataTable, LoadingShell } from "@/components/dashboard/admin-skeletons";

export default function TeamLoading() {
  return <LoadingShell label="team"><PageHeader title="Team" meta={<Skeleton className="h-4 w-24" />} actions={<Skeleton className="h-9 w-32 rounded-full" />} /><DataTable headers={["Member", "Role", "Status", "Joined", "Actions"]} rows={5} cell={{ 0: <div className="flex items-center gap-3"><Skeleton className="size-8 shrink-0 rounded-full" /><div className="space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-40" /></div></div> }} /></LoadingShell>;
}
