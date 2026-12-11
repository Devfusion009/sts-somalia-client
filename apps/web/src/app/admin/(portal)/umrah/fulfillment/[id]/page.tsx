import type { Metadata } from "next";
import { CaseWorkspace } from "@/modules/umrah/components/v2/case-workspace";
import { activeSetters } from "../setters";

export const metadata: Metadata = { title: "Umrah fulfillment" };

export default async function AdminCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CaseWorkspace scope="admin" caseId={id} backHref="/admin/umrah/fulfillment" setters={await activeSetters()} />;
}
