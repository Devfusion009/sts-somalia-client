import { LoadingShell, Section, FormFields, Fields } from "@/components/dashboard/admin-skeletons";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function AccountLoading() {
  return <LoadingShell label="account">
    <PageHeader title="My Account" />
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-5">
      <Skeleton className="size-16 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-6 w-48 max-w-full" /><Skeleton className="h-4 w-56 max-w-full" /></div>
      <Skeleton className="h-9 w-28" />
    </div>
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-card lg:grid-cols-3 xl:grid-cols-6">{["Flight bookings", "Hotel bookings", "Visa applications", "Umrah bookings", "Saved travelers", "Documents saved"].map(label => <div key={label} className="flex items-center gap-3 p-4"><Skeleton className="size-10 shrink-0 rounded-xl" /><div className="min-w-0"><div className="text-xs text-muted-foreground">{label}</div><Skeleton className="mt-1 h-7 w-12" /></div></div>)}</div>
    <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <Section title="Contact details"><FormFields labels={["Full name", "Sign-in email", "Mobile number", "Country of residence"]} button="Save" /></Section>
      <Section title="Identity & travel documents"><Fields labels={["Passport holder", "Date of birth", "Nationality", "Gender", "Passport number", "Issue date", "Expiry date"]} cols={2} /></Section>
    </div>
  </LoadingShell>;
}
