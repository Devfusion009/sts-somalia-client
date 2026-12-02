import { LoadingShell } from "@/components/dashboard/admin-skeletons";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { PanelPairSkeleton, StatRowSkeleton } from "@/components/dashboard/skeletons";
import { AdminWorkspace } from "./admin-workspace";

export default function AdminLoading() {
  return <LoadingShell label="dashboard">
    <PageHeader title="Dashboard" actions={<Skeleton className="h-10 w-64 max-w-full" />} />
    <AdminWorkspace />
    <StatRowSkeleton />
    <PanelPairSkeleton />
    <PanelPairSkeleton rows={4} />
  </LoadingShell>;
}
