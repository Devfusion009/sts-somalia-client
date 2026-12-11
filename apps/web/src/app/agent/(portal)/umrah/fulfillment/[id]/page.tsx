import type { Metadata } from "next";
import { CaseWorkspace } from "@/modules/umrah/components/v2/case-workspace";

export const metadata: Metadata = { title: "Umrah fulfillment" };

export default async function AgentCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseWorkspace scope="agency" caseId={id} backHref="/agent/umrah/fulfillment" />;
}
