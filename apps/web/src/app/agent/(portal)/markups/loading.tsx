import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { DataTable, LoadingShell, Section } from "@/components/dashboard/admin-skeletons";

export default function MarkupsLoading() {
  return <LoadingShell label="pricing and markups"><PageHeader title="Pricing & markups" /><div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
    <div className="min-w-0 space-y-6"><DataTable heading="Active rules" headers={["Applies to", "Markup", "Actions"]} rows={4} /><DataTable heading="Change requests" headers={["Applies to", "Requested", "Status", "Reviewed", "Actions"]} rows={3} /></div>
    <Section title="Add or update a rule"><div className="space-y-5"><div className="space-y-2"><div className="text-sm font-medium">Applies to</div><Skeleton className="h-9 w-full" /></div><div className="grid grid-cols-2 gap-3">{["Type", "Markup (%)"].map(label => <div key={label} className="space-y-2"><div className="text-sm font-medium">{label}</div><Skeleton className="h-9 w-full" /></div>)}</div><Skeleton className="h-9 w-full rounded-full" /></div></Section>
  </div></LoadingShell>;
}
