import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingShell, Section } from "@/components/dashboard/admin-skeletons";

export default function SecurityLoading() {
  return <LoadingShell label="security" className="max-w-2xl"><PageHeader title="Security" />
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border">{["Agent Code", "Email"].map(label => <div key={label} className="min-w-0 bg-secondary/40 px-4 py-3"><div className="text-xs text-muted-foreground">{label}</div><Skeleton className="mt-2 h-6 w-40 max-w-full" /></div>)}</div>
    <Section title="Password & sign-in"><div className="space-y-5">{["Current password", "New password", "Confirm new password"].map(label => <div key={label} className="space-y-2"><div className="text-sm font-medium">{label}</div><Skeleton className="h-9 w-full" /></div>)}<div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4"><span className="flex items-center gap-2.5 text-xs"><Skeleton className="size-4" />Sign out of other devices</span><Skeleton className="h-9 w-36 rounded-full" /></div></div></Section>
    <Section title="Two-factor authentication"><div className="space-y-4"><Skeleton className="h-5 w-24 rounded-full" /><Skeleton className="h-9 w-48" /></div></Section>
  </LoadingShell>;
}
