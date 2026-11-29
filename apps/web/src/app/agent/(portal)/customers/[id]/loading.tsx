import { DataTable, EntityHead, Fields, LoadingShell, Section } from "@/components/dashboard/admin-skeletons";

export default function CustomerLoading() {
  return <LoadingShell label="customer details">
    <EntityHead logo actions={["w-28", "w-24"]} />
    <Section title="Contact"><Fields labels={["Phone", "Email"]} cols={2} /></Section>
    <DataTable heading="Bookings" headers={["Order", "Items", "Status", "Total", "Date"]} rows={5} />
  </LoadingShell>;
}
