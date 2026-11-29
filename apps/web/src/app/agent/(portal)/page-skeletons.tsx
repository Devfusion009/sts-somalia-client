import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { Chips, DataTable, LoadingShell, Pager, Section } from "@/components/dashboard/admin-skeletons";
import { BOOKING_PRODUCTS, BOOKING_QUEUES } from "@/modules/agencies/booking-filters";
import { ServiceLauncher } from "./service-launcher";
import styles from "./workspace.module.css";
import directory from "./customers/customers.module.css";

export function AgentMetricsSkeleton({ wallet = false }: { wallet?: boolean }) {
  return <>{["Total bookings", "Sales value", "My commission", ...(wallet ? ["Wallet balance"] : [])].map(label => (
    <div key={label} className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-5">
      <div className="text-sm font-medium">{label}</div>
      <Skeleton className="h-7 w-28 max-w-full" />
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-3 w-36 max-w-full" />
    </div>
  ))}</>;
}

export function RecentBookingsSkeleton() {
  return <Section title="Recent bookings"><div className="divide-y divide-border">{Array.from({ length: 4 }, (_, i) => (
    <div key={i} className="flex items-center gap-3 py-4">
      <Skeleton className="size-9 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
      <Skeleton className="h-5 w-20 rounded-full" />
    </div>
  ))}</div></Section>;
}

export function BookingOverviewSkeleton() {
  return <Section title="Booking overview">
    <div className="mx-auto my-6 size-40 rounded-full border-[24px] border-muted" aria-hidden="true" />
    <div className="space-y-4">{BOOKING_PRODUCTS.slice(1).map(item => <div key={item.key} className="flex items-center justify-between gap-4 text-sm"><span>{item.label}</span><Skeleton className="h-4 w-12" /></div>)}</div>
  </Section>;
}

export function AgentDashboardSkeleton() {
  return <LoadingShell label="dashboard">
    <div className="flex flex-wrap items-start justify-between gap-4"><div className="space-y-2"><Skeleton className="h-9 w-56" /><Skeleton className="h-4 w-40" /></div><Skeleton className="h-10 w-64 max-w-full" /></div>
    <div className={styles.metrics}><AgentMetricsSkeleton wallet /></div>
    <section className="space-y-3"><h2 className="font-heading text-base font-semibold">Book travel</h2><ServiceLauncher row /></section>
    <div className={styles.overviewGrid}><RecentBookingsSkeleton /><BookingOverviewSkeleton /></div>
  </LoadingShell>;
}

function MobileRows({ customers = false }: { customers?: boolean }) {
  return <div className={customers ? "space-y-3 sm:hidden" : "space-y-3 lg:hidden"}>{Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-4 rounded-2xl border border-border bg-card p-4">
    <div className="flex justify-between gap-4"><Skeleton className="h-5 w-36" /><Skeleton className="h-5 w-20 rounded-full" /></div>
    <Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/2" />
    <div className="flex justify-between gap-4 border-t border-border pt-3"><Skeleton className="h-4 w-24" /><Skeleton className="h-8 w-28 rounded-lg" /></div>
  </div>)}</div>;
}

export function AgentBookingsSkeleton() {
  return <LoadingShell label="bookings">
    <PageHeader title="Bookings" actions={<Skeleton className="h-9 w-28 rounded-full" />} />
    <section aria-label="Booking filters" className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <Chips labels={BOOKING_QUEUES.map(item => item.label)} />
      <div className="grid gap-3 border-y border-border py-4 sm:grid-cols-2 xl:grid-cols-[minmax(15rem,1fr)_10rem_10rem_9rem_auto]">
        {["Search bookings", "Booked from", "Booked to", "Order"].map((label, i) => <div key={label} className={`space-y-2 ${i === 0 ? "sm:col-span-2 xl:col-span-1" : ""}`}><div className="text-sm font-medium">{label}</div><Skeleton className="h-9 w-full" /></div>)}
        <Skeleton className="h-9 w-20 self-end" />
      </div>
      <Chips labels={BOOKING_PRODUCTS.map(item => item.label)} />
    </section>
    <MobileRows />
    <div className="hidden lg:block"><DataTable headers={["Order", "Booking", "Customer", "Status", "Total", "Actions"]} rows={6} /></div>
    <Pager />
  </LoadingShell>;
}

export function AgentCustomersSkeleton() {
  return <LoadingShell label="customers" className={directory.page}>
    <PageHeader title="Customers" actions={<Skeleton className="h-9 w-32 rounded-full" />} />
    <div className={directory.toolbar}><Skeleton className="h-10 w-full sm:max-w-96" /><Skeleton className="h-9 w-20" /><div className={directory.sort}>Sort by<Skeleton className="h-10 w-40" /></div></div>
    <div className={directory.sectionHeading}><h2>Customer directory <Skeleton className="h-5 w-8 rounded-full" /></h2><Skeleton className="h-3 w-16" /></div>
    <MobileRows customers />
    <div className="hidden sm:block"><DataTable headers={["Customer", "Contact", "Contact status", "Bookings", "Total spent", "Last booking", "Actions"]} rows={6} /></div>
    <Pager />
  </LoadingShell>;
}

