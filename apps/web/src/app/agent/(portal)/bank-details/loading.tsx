import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingShell } from "@/components/dashboard/admin-skeletons";
import { ProfileRow } from "../settings-skeletons";

export default function BankDetailsLoading() {
  return <LoadingShell label="bank details" className="mx-auto w-full max-w-5xl"><PageHeader title="Bank details" /><div className="divide-y divide-border rounded-2xl border border-border bg-card shadow-xs"><ProfileRow title="Payout account"><div className="space-y-5"><div className="flex items-center gap-4"><Skeleton className="size-12 shrink-0 rounded-xl" /><div className="min-w-0 space-y-2"><Skeleton className="h-7 w-40" /><Skeleton className="h-5 w-32" /></div></div><dl className="grid gap-x-5 gap-y-5 text-sm sm:grid-cols-2">{["Account holder", "Account number", "Branch", "SWIFT/BIC"].map(label => <div key={label} className="min-w-0"><dt className="text-xs font-medium text-muted-foreground">{label}</dt><dd><Skeleton className="mt-1.5 h-11 w-full rounded-xl" /></dd></div>)}</dl></div></ProfileRow><div className="flex justify-end gap-3 px-5 py-4 sm:px-7"><Skeleton className="h-9 w-24 rounded-full" /><Skeleton className="h-9 w-32 rounded-full" /></div></div></LoadingShell>;
}
