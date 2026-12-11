import type { Metadata } from "next";
import { CaseWorkspace } from "@/modules/umrah/components/v2/case-workspace";

export const metadata: Metadata = { title: "Booking" };

export default async function SetterCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseWorkspace scope="setter" caseId={id} backHref="/umrah-setter" />;
}
