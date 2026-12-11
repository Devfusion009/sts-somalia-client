import { LoadingShell, Pager } from "@/components/dashboard/admin-skeletons";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function PersonalBookingsLoading() {
  return <LoadingShell label="personal bookings">
    <PageHeader title="Personal bookings" meta={<Skeleton className="h-4 w-24" />} />
    <Card className="overflow-hidden py-0"><div className="divide-y divide-border">{Array.from({ length: 6 }, (_, i) => <div key={i} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
      <Skeleton className="size-9 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-4 w-3/4 sm:w-64" /><Skeleton className="h-3 w-32" /></div>
      <div className="ml-13 flex items-center gap-3 sm:ml-0"><Skeleton className="h-5 w-20 rounded-full" /><Skeleton className="h-4 w-28" /></div>
    </div>)}</div></Card>
    <Pager />
  </LoadingShell>;
}
