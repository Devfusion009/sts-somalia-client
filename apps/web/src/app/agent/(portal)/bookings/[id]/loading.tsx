import { DataTable, DetailHead, Fields, LoadingShell, Section } from "@/components/dashboard/admin-skeletons";

export default function BookingLoading() {
  return <LoadingShell label="booking details">
    <DetailHead back="Bookings" actions={["w-28"]} />
    <Section title="Customer"><Fields labels={["Name", "Phone"]} cols={2} /></Section>
    <Section title="Items"><Fields labels={["Booking", "Total"]} cols={2} /></Section>
    <DataTable heading="Payments" headers={["Date", "Method", "Reference", "Status", "Amount"]} rows={3} />
  </LoadingShell>;
}
