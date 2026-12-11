import { LoadingShell } from "@/components/dashboard/admin-skeletons";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function CalendarLoading() {
  return <LoadingShell label="booking calendar">
    <PageHeader title="Booking calendar" />
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2"><Skeleton className="size-10 rounded-full" /><Skeleton className="h-7 w-36" /><Skeleton className="size-10 rounded-full" /></div>
        <div className="flex flex-wrap gap-1.5">{["Holidays", "Hotel", "Flight", "Umrah", "Event Hall"].map(label => <span key={label} className="flex h-7 items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 text-xs text-muted-foreground max-sm:h-9"><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{label}</span>)}</div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-7 gap-px bg-border text-xs font-medium text-muted-foreground">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <div key={day} className="bg-muted px-2 py-1.5 text-center">{day}</div>)}</div>
          <div className="grid grid-cols-7 gap-px bg-border">{Array.from({ length: 35 }, (_, i) => <div key={i} className="min-h-24 space-y-3 bg-card p-1.5"><Skeleton className="h-3.5 w-5" />{i % 3 === 1 ? <Skeleton className="h-3 w-4/5" /> : null}{i % 5 === 2 ? <Skeleton className="h-3 w-2/3" /> : null}</div>)}</div>
        </div>
      </div>
    </div>
  </LoadingShell>;
}
