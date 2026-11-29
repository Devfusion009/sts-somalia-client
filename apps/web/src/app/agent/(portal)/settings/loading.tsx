import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingShell } from "@/components/dashboard/admin-skeletons";
import { ProfileRow, ProfileFields } from "../settings-skeletons";

export default function AgencyProfileLoading() {
  return <LoadingShell label="agency profile" className="mx-auto w-full max-w-5xl">
    <PageHeader title="Agency profile" />
    <div className="divide-y divide-border rounded-2xl border border-border bg-card shadow-xs">
      <ProfileRow title="Logo"><div className="flex flex-wrap items-center gap-4"><Skeleton className="size-24 rounded-2xl" /><Skeleton className="h-9 w-32" /></div></ProfileRow>
      <ProfileRow title="Business details"><ProfileFields labels={["Agency name", "Legal name", "Registration number", "Country"]} /></ProfileRow>
      <ProfileRow title="Contact"><ProfileFields labels={["Contact email", "Contact phone", "Website", "Office address"]} /></ProfileRow>
      <ProfileRow title="About"><div className="space-y-2"><div className="text-sm font-medium">About the agency</div><Skeleton className="h-28 w-full rounded-xl" /></div></ProfileRow>
      <div className="flex justify-end px-5 py-4 sm:px-7"><Skeleton className="h-11 w-full rounded-full sm:w-40" /></div>
    </div>
  </LoadingShell>;
}
