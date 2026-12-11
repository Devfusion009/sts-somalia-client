"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { getAgentService } from "@/modules/agencies/services";
import { DataTable, FormFields, LoadingShell, Section } from "@/components/dashboard/admin-skeletons";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ServiceLauncher } from "../service-launcher";

function ServiceLoading() {
  return <LoadingShell label="new booking" className="mx-auto w-full max-w-6xl"><PageHeader title="Choose a service" /><ServiceLauncher desk /></LoadingShell>;
}

function BookingDeskLoading() {
  const params = useSearchParams();
  const service = getAgentService(params.get("service") ?? undefined);
  if (!service) return <ServiceLoading />;
  return <LoadingShell label="booking customer" className="mx-auto w-full max-w-6xl">
    <PageHeader title="Who is travelling?" actions={<span className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold">{service.label}</span>} />
    <div className="grid gap-3 sm:grid-cols-2">{["Existing customer", "New customer"].map(label => <div key={label} className="rounded-xl border border-border bg-card p-5 font-medium">{label}</div>)}</div>
    {params.get("customer") === "new" ? <Section title="New customer"><FormFields labels={["Full name", "Mobile number", "Email"]} cols={2} button="Continue" /></Section> : <Section title="Select travellers">
      <div className="mb-4 flex gap-3"><Skeleton className="h-10 flex-1" /><Skeleton className="h-10 w-24" /></div>
      <DataTable headers={["Customer", "Contact", "Travel documents", "Actions"]} rows={5} />
    </Section>}
  </LoadingShell>;
}

export default function Loading() {
  return <Suspense fallback={<ServiceLoading />}><BookingDeskLoading /></Suspense>;
}
